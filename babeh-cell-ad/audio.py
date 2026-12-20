import numpy as np, subprocess, wave, sys
SR = 44100
DUR = 59.6
N = int(DUR * SR)
rs = np.random.RandomState(7)
BEAT = 60 / 128
T0 = 12.55  # the drop
def beat(k): return T0 + (k - 27) * BEAT   # beat grid aligned to drop

L = np.zeros(N, np.float32); R = np.zeros(N, np.float32)
MUS = [np.zeros(N, np.float32), np.zeros(N, np.float32)]
SFX = [np.zeros(N, np.float32), np.zeros(N, np.float32)]
VOX = [np.zeros(N, np.float32), np.zeros(N, np.float32)]
REV = [np.zeros(N, np.float32), np.zeros(N, np.float32)]

def mix(bus, sig, t, gain=1.0, pan=0.0, rev=0.0):
    i0 = int(t * SR)
    if i0 >= N or i0 + len(sig) <= 0: return
    a = max(0, -i0); sig = sig[a:]; i0 = max(i0, 0)
    n = min(len(sig), N - i0); sig = sig[:n]
    th = (pan + 1) * np.pi / 4; gl, gr = np.cos(th), np.sin(th)
    bus[0][i0:i0 + n] += sig * gain * gl; bus[1][i0:i0 + n] += sig * gain * gr
    if rev: REV[0][i0:i0 + n] += sig * gain * rev * gl; REV[1][i0:i0 + n] += sig * gain * rev * gr

def tt(d): return np.arange(int(d * SR)) / SR
def midi(m): return 440.0 * 2 ** ((m - 69) / 12)
def env_ad(n, a, d, p=3.0):
    x = np.arange(n) / SR; e = np.exp(-x * p / max(d, 1e-3)); e[: int(a * SR)] *= np.linspace(0, 1, int(a * SR)) if int(a * SR) > 0 else 1; return e

def stft_filter(x, maskfn, win=2048, hop=512):
    n = len(x); pad = np.pad(x, (win, win)); out = np.zeros(len(pad)); w = np.hanning(win)
    fr = np.fft.rfftfreq(win, 1 / SR); nfr = (len(pad) - win) // hop
    for i in range(nfr):
        s = i * hop; seg = pad[s:s + win] * w
        sp = np.fft.rfft(seg) * maskfn((s - win) / SR / max(n / SR, 1e-6), fr)
        out[s:s + win] += np.fft.irfft(sp, win) * w
    return (out / 1.5)[win:win + n]

def band_noise(d, f0, f1, bw=0.6, seed=0):
    r = np.random.RandomState(seed); x = r.randn(int(d * SR))
    def m(k, fr):
        k = min(max(k, 0), 1); fc = f0 * (f1 / f0) ** k; return np.exp(-0.5 * (np.log2(np.maximum(fr, 20) / fc) / bw) ** 2)
    return stft_filter(x, m)

def hp_noise(d, fc, seed=0):
    r = np.random.RandomState(seed); x = r.randn(int(d * SR)); return stft_filter(x, lambda k, fr: 1 / (1 + (fc / np.maximum(fr, 1)) ** 4))

# ---------------- instruments ----------------
def kick(vol=1.0):
    t = tt(0.42); f = 45 + 110 * np.exp(-t * 28); ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t * 7.5) + 0.25 * np.sin(2 * ph) * np.exp(-t * 20)
    s[:60] += np.linspace(0.6, 0, 60); return s * vol
def snare_clap(vol=1.0):
    n = band_noise(0.3, 1800, 1800, 1.2, 3) * np.exp(-tt(0.3) * 16)
    t = tt(0.3); b = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 22) * 0.5
    return (n * 2.0 + b) * vol
def hat(open_=False, vol=1.0):
    d = 0.22 if open_ else 0.06; s = hp_noise(d, 7500, 5) * np.exp(-tt(d) * (14 if open_ else 55)); return s * vol * 1.6
def bass(f, d, vol=1.0):
    t = tt(d); s = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.3 for k in range(1, 7)); e = np.minimum(1, t * 200) * np.exp(-t * 3.2) ; return s * e * vol * 0.55
def pluck(f, d=0.28, vol=1.0):
    t = tt(d); s = sum(np.sin(2 * np.pi * f * k * t + k) / k for k in range(1, 6)) * np.exp(-t * 12) ; return s * vol * 0.35
def pad(notes, d, vol=1.0):
    t = tt(d); s = np.zeros_like(t)
    for f in notes:
        for dt in (0.996, 1.0, 1.004):
            s += sum(np.sin(2 * np.pi * f * dt * k * t + rs.rand() * 6) / k ** 1.4 for k in range(1, 7))
    a = np.minimum(1, t / 0.6) * np.minimum(1, (d - t) / 0.5); return s * a * vol * 0.05
def ping(f=1320, vol=1.0, d=0.5):
    t = tt(d); return (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t)) * np.exp(-t * 9) * vol * 0.4
def chime(f, vol=1.0, d=1.2):
    t = tt(d); return (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2 * t) + 0.25 * np.sin(2 * np.pi * f * 3.01 * t)) * np.exp(-t * 3.2) * np.minimum(1, t * 400) * vol * 0.3
def boom(vol=1.0, d=2.4):
    t = tt(d); f = 28 + 90 * np.exp(-t * 6); ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t * 1.7) + 0.4 * np.sin(2 * ph) * np.exp(-t * 4)
    n = band_noise(d, 3000, 400, 1.2, 11) * np.exp(-t * 4) * 1.4; return (s + n) * vol
def zap(vol=1.0, d=0.9, seed=0):
    r = np.random.RandomState(seed); t = tt(d); x = hp_noise(d, 3000, seed) * 2.0
    g = (r.rand(int(d * 60)) > 0.45).astype(float); g = np.repeat(g, SR // 60 + 1)[: len(t)]
    return x * g * np.exp(-t * 3) * vol
def whoosh(d=0.7, up=True, vol=1.0, seed=0):
    n = band_noise(d, 300 if up else 4000, 4000 if up else 300, 0.7, seed); t = tt(d)
    e = np.sin(np.pi * np.minimum(1, t / d)) ** 1.5; return n * e * 2.4 * vol
def riser(d, vol=1.0, seed=0):
    n = band_noise(d, 400, 7000, 0.9, seed); t = tt(d); e = (t / d) ** 2
    f = 200 * (12 ** (t / d)); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25
    return (n * 2.0 + s) * e * vol
def reverse_swell(d, vol=1.0, seed=0):
    return band_noise(d, 800, 3000, 0.8, seed) * (np.linspace(0, 1, int(d * SR)) ** 3) * 2.0 * vol
def ring_tone(d=0.8, vol=1.0):
    t = tt(d); s = (np.sin(2 * np.pi * 1000 * t) + np.sin(2 * np.pi * 1300 * t)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 22 * t))) * 0.5
    g = ((t % 0.4) < 0.28).astype(float) * np.minimum(1, t * 100); return s * g * vol * 0.35
def clink(f=2600, vol=1.0):
    t = tt(0.35); return (np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * f * 1.51 * t)) * np.exp(-t * 18) * vol * 0.35
def pop(vol=1.0):
    t = tt(0.12); f = 900 - 5000 * t; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 35) * vol * 0.5
def tick(vol=1.0):
    t = tt(0.05); return np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 90) * vol * 0.6

# ---------------- music ----------------
CH = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]   # Am F C G (triads, octave 3-4)
ROOT = [33, 29, 36, 31]
def chord_at(t): return int(max(0, (t - T0)) // (BEAT * 4)) % 4 if t >= T0 else 0

def drums(t_start, t_end, kick_on=True, full=True, vol=1.0, hats=True):
    k = 0
    while beat(k) < t_end:
        tb = beat(k)
        if tb >= t_start:
            if kick_on: mix(MUS, kick(), tb, 0.95 * vol, 0)
            if full and k % 2 == 1: mix(MUS, snare_clap(), tb, 0.5 * vol, 0.05, rev=0.25)
            if hats:
                mix(MUS, hat(True), tb + BEAT / 2, 0.30 * vol, 0.25)
                if full:
                    for s in (0.25, 0.75): mix(MUS, hat(False), tb + BEAT * s, 0.16 * vol, -0.2)
        k += 1

def bassline(t_start, t_end, vol=1.0):
    k = 0
    while beat(k) < t_end:
        tb = beat(k)
        if tb >= t_start:
            ch = chord_at(tb); f = midi(ROOT[ch])
            mix(MUS, bass(f, BEAT * 0.45), tb + BEAT / 2, 0.9 * vol, 0)
        k += 1

def arps(t_start, t_end, vol=1.0, octave=12, step=0.25):
    pat = [0, 1, 2, 1, 2, 1, 0, 2]
    k = 0
    while beat(k) < t_end:
        tb = beat(k)
        for j in range(int(1 / step)):
            ts = tb + j * BEAT * step
            if ts >= t_start and ts < t_end:
                ch = CH[chord_at(ts)]; i = pat[(k * int(1 / step) + j) % len(pat)]
                f = midi(ch[i % 3] + octave + (12 if (k * 4 + j) % 8 == 7 else 0))
                mix(MUS, pluck(f, 0.3), ts, vol * (0.8 + 0.2 * ((j % 2) == 0)), pan=-0.4 + 0.8 * ((j % 4) / 3), rev=0.3)
        k += 1

def pads(t_start, t_end, vol=1.0):
    k0 = int((t_start - T0) // (BEAT * 4)) if t_start >= T0 else -1
    t = T0 + k0 * BEAT * 4 if t_start >= T0 else t_start
    i = 0
    while t < t_end:
        ch = CH[(k0 + i) % 4] if t_start >= T0 else CH[0]
        d = BEAT * 4 + 0.4 if t_start >= T0 else (t_end - t_start)
        mix(MUS, pad([midi(n) for n in ch], d, vol), max(t, t_start), 1, 0, rev=0.5)
        i += 1; t += BEAT * 4
        if t_start < T0: break

# ================= BUILD THE TRACK =================
def build():
    # ---- S1 (0-5): tension
    mix(SFX, boom(1.1), 0.30, 0.9, 0, rev=0.4)
    mix(SFX, whoosh(0.9, True, 1.0, 1), 0.05, 0.6, 0, rev=0.3)
    for tm, hz in ((0.7, 'a'), (1.95, 'b'), (3.05, 'c')):
        mix(SFX, boom(0.5, 1.0), tm, 0.55, 0); mix(SFX, whoosh(0.35, False, 1, int(tm * 10)), tm - 0.05, 0.4)
    mix(MUS, pad([midi(33), midi(40), midi(45)], 4.9, 1.6), 0.1, 0.8, 0, rev=0.6)
    for i in range(16):  # notification pings
        ts = 0.7 + i * 0.24 + 0.2; f = [880, 1175, 1320, 1568, 1047][i % 5]
        mix(SFX, ping(f, 0.8), ts, 0.45, -0.7 + 1.4 * ((i * 0.37) % 1), rev=0.2)
    for i in range(10): mix(SFX, pop(0.8), 1.0 + i * 0.3 + 0.12, 0.35, -0.6 + 1.2 * ((i * 0.53) % 1))
    k = 0
    while beat(k) < 5.0:
        tb = beat(k)
        if tb > 0.6: mix(MUS, kick(), tb, 0.35 + 0.35 * min(1, tb / 4.5), 0)
        k += 1
    mix(SFX, riser(4.3, 0.9, 4), 0.5, 0.55, 0)
    mix(SFX, whoosh(0.5, True, 1, 9), 4.5, 0.7); mix(SFX, boom(0.9, 1.5), 5.0, 0.8, 0, rev=0.3)
    # ---- S2 (5-12)
    mix(MUS, pad([midi(33), midi(40), midi(45), midi(48)], 7.0, 1.6), 5.0, 0.9, 0, rev=0.6)
    arps(5.0, 12.0, 0.5, 12, 0.25)
    k = 0
    while beat(k) < 12.0:
        tb = beat(k)
        if tb >= 5.0 and tb < 12.0:
            mix(MUS, kick(), tb, 0.8 if tb > 8.0 else 0.45, 0)
            if tb > 8.0: mix(MUS, hat(True), tb + BEAT / 2, 0.25, 0.2)
            if tb > 9.5 and k % 2 == 1: mix(MUS, snare_clap(), tb, 0.45, 0)
        k += 1
    mix(MUS, bass(midi(33), 5.0), 5.0, 0.4)
    for tm in (5.85, 6.65, 7.55, 8.45):
        mix(SFX, whoosh(0.45, True, 1, int(tm * 7)), tm - 0.1, 0.55, 0.3 * (1 if tm in (6.65, 8.45) else -1)); mix(SFX, ping(1568, 1), tm + 0.25, 0.5, 0)
    for i in range(9):
        ts = 6.3 + i * 0.52; mix(SFX, ping([740, 988, 1245][i % 3], 0.8, 0.3), ts, 0.4, -0.7 + 1.4 * ((i * 0.41) % 1))
        mix(SFX, tick(), ts + 0.12, 0.3, 0)
    mix(SFX, riser(2.0, 1.0, 21), 10.0, 0.75, 0)
    for j in range(8): mix(SFX, tick(), 10.2 + j * 0.23, 0.35 + 0.05 * j)
    # ---- 12.0 time stop: cut
    for b in (MUS, SFX):
        for ch in b: ch[int(11.98 * SR):int(12.55 * SR)] *= np.linspace(1, 0, int(0.57 * SR)) ** 4 if False else 0.0
    t = tt(0.55); f = 700 * np.exp(-t * 7) + 38; mix(SFX, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.5) * 0.7, 11.98, 0.8, 0, rev=0.4)
    mix(SFX, tick(1.2), 12.2, 0.8, -0.3); mix(SFX, tick(1.0), 12.38, 0.8, 0.3)
    mix(SFX, reverse_swell(0.5, 1.0, 5), 12.05, 0.55, 0)
    # ---- 12.55 DROP
    mix(SFX, boom(1.6, 3.0), T0, 1.0, 0, rev=0.5); mix(SFX, zap(1.0, 1.1, 2), T0 + 0.02, 0.8, 0.2, rev=0.3); mix(SFX, zap(0.7, 0.8, 4), T0 + 0.1, 0.55, -0.3)
    mix(SFX, whoosh(1.2, True, 1, 14), T0 + 0.05, 0.6, 0)
    for j, f in enumerate([880, 1318, 1760, 2093, 2637]): mix(SFX, chime(f, 0.8, 1.6), T0 + 0.1 + j * 0.07, 0.4, -0.5 + 0.25 * j, rev=0.6)
    drums(T0, 35.8, True, True, 1.0)
    bassline(T0, 35.8, 1.0)
    arps(T0 + 0.0, 35.8, 0.75, 12, 0.25)
    pads(T0, 35.8, 1.1)
    # logo letters
    for i in range(9):
        delay = i * 0.07 if i < 5 else 0.42 + (i - 5) * 0.08
        tl = T0 + 0.25 + delay + 0.55; mix(SFX, whoosh(0.35, False, 1, 30 + i), tl - 0.35, 0.35, -0.4 + 0.2 * (i % 5)); mix(SFX, clink(1800 + i * 90, 1), tl + 0.1, 0.35, -0.5 + 0.12 * i, rev=0.3)
    mix(SFX, whoosh(0.6, True, 1, 40), 15.0, 0.55); mix(SFX, chime(midi(81), 1, 1.5), 15.15, 0.55, 0, rev=0.5)
    # ---- services
    from math import floor
    S0, SL = 18.6, 2.2
    scale = [81, 84, 88, 91, 93]
    for i in range(7):
        s = S0 + i * SL
        mix(SFX, whoosh(0.45, i % 2 == 0, 1, 50 + i), s - 0.2, 0.7, -0.4 if i % 2 == 0 else 0.4)
        mix(SFX, boom(0.45, 0.9), s, 0.6, 0)
        for j in range(3): mix(SFX, chime(midi(scale[(i + j * 2) % 5]), 0.8, 1.0), s + 0.12 + j * 0.09, 0.55, -0.3 + 0.3 * j, rev=0.5)
        mix(SFX, whoosh(0.3, False, 1, 70 + i), s + SL - 0.3, 0.35)
    # service specific
    s = S0 + 1 * SL; mix(SFX, band_noise(1.2, 400, 3000, 0.5, 8) * np.linspace(0, 1, int(1.2 * SR)) * 1.5, s + 0.5, 0.4); mix(SFX, chime(midi(96), 1, 0.9), s + 1.7, 0.6, 0.2, rev=0.4)
    s = S0 + 3 * SL
    for i in range(6): mix(SFX, clink(2200 + 200 * i, 1), s + 0.45 + i * 0.16 + 0.3, 0.5, 0.3, rev=0.2)
    mix(SFX, chime(midi(93), 1, 0.9), s + 1.45, 0.6, -0.2, rev=0.4)
    s = S0 + 4 * SL; mix(SFX, whoosh(0.7, False, 1, 90), s + 0.2, 0.5); mix(SFX, chime(midi(88), 1, 1.0), s + 0.9, 0.55, 0.1, rev=0.4)
    s = S0 + 5 * SL; mix(SFX, tick(1), s + 0.8, 0.8, 0.2); mix(SFX, chime(midi(91), 1, 1.0), s + 1.15, 0.65, 0, rev=0.4); mix(SFX, chime(midi(95), 1, 1.0), s + 1.3, 0.5, 0.2, rev=0.4)
    s = S0 + 6 * SL
    for j in range(3): mix(SFX, whoosh(0.35, True, 1, 100 + j), s + 0.25 + j * 0.6, 0.35, 0.2)
    mix(SFX, riser(1.8, 1.0, 33), 34.0, 0.7, 0);
    for j in range(7): mix(SFX, ping(midi(81 + [0, 2, 4, 7, 9, 12, 14][j]), 0.9, 0.4), 34.0 + j * 0.2, 0.4, -0.6 + 0.2 * j, rev=0.4)
    # ---- S5 (35.8-42.6)
    for b in (MUS,):
        for ch in b: ch[int(35.8 * SR):int(42.6 * SR)] *= 0.55
    mix(SFX, boom(0.9, 1.6), 35.8, 0.8, 0, rev=0.4); mix(SFX, whoosh(0.5, False, 1, 120), 35.75, 0.6)
    for tm in (36.15, 36.37, 36.59): mix(SFX, whoosh(0.45, True, 1, int(tm * 9)), tm - 0.15, 0.55, 0.3 * (1 if tm == 36.37 else -1)); mix(SFX, pop(1), tm + 0.35, 0.5)
    for tm, m in ((37.15, 88), (39.1, 91), (40.55, 95)):
        mix(SFX, chime(midi(m), 1, 1.4), tm, 0.7, 0, rev=0.5); mix(SFX, chime(midi(m + 12), 1, 1.0), tm + 0.08, 0.35, 0.3, rev=0.5); mix(SFX, tick(1.2), tm - 0.04, 0.6)
    mix(SFX, riser(1.3, 1.0, 55), 41.3, 0.8, 0)
    # ---- S6 (42.6-54.4)
    mix(SFX, whoosh(0.45, True, 1, 130), 42.4, 0.8); mix(SFX, boom(1.4, 2.0), 42.7, 0.9, 0, rev=0.4)
    for b in (MUS,):
        pass
    drums(42.7, 54.4, True, True, 1.05); bassline(42.7, 54.4, 1.0); arps(42.7, 54.4, 0.8, 12, 0.25); pads(42.7, 54.4, 1.1)
    for j in range(2): mix(SFX, ring_tone(0.82, 1.0), 43.55 + j * 0.0 + j * 0.84, 0.55, 0.0, rev=0.2)
    mix(SFX, boom(0.9, 1.3), 43.75, 0.7, 0)
    for tm in (44.4, 49.4):
        mix(SFX, whoosh(0.5, True, 1, int(tm)), tm - 0.2, 0.75); mix(SFX, chime(midi(88), 1, 1.2), tm + 0.2, 0.6, 0, rev=0.4); mix(SFX, chime(midi(95), 1, 1.0), tm + 0.32, 0.45, 0.2, rev=0.4); mix(SFX, boom(0.5, 0.8), tm + 0.05, 0.5)
    mix(SFX, riser(1.5, 1.0, 66), 52.9, 0.7, 0)
    # ---- finale
    for ch in MUS: ch[int(54.3 * SR):int(54.45 * SR)] *= 0.0
    mix(SFX, reverse_swell(0.3, 1, 77), 54.1, 0.8)
    mix(SFX, boom(1.7, 3.2), 54.4, 1.0, 0, rev=0.6); mix(SFX, zap(1.0, 1.0, 9), 54.42, 0.8, 0.2, rev=0.3)
    for j, f in enumerate([880, 1318, 1760, 2093, 2637, 3136]): mix(SFX, chime(f, 0.8, 2.2), 54.5 + j * 0.06, 0.45, -0.6 + 0.24 * j, rev=0.7)
    drums(54.45, 57.6, True, False, 0.9, hats=False); bassline(54.45, 57.6, 0.9)
    mix(MUS, pad([midi(57), midi(60), midi(64), midi(69)], 4.6, 1.6), 54.45, 1.0, 0, rev=0.7)
    mix(SFX, whoosh(0.4, True, 1, 150), 55.7, 0.5); mix(SFX, boom(0.7, 1.0), 55.9, 0.6)
    mix(SFX, chime(midi(93), 1, 3.0), 57.6, 0.7, 0, rev=0.8); mix(SFX, chime(midi(81), 1, 3.0), 57.62, 0.5, 0.2, rev=0.8)

# ---------------- voice ----------------
def load(name, a=None, b=None):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'audio/{name}.mp3', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], capture_output=True)
    x = np.frombuffer(p.stdout, np.float32).copy()
    if a is not None: x = x[int(a * SR):int(b * SR)]
    x = x - np.mean(x); n = len(x); f = min(int(0.012 * SR), n // 4); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    pk = np.sqrt(np.mean(x ** 2)) + 1e-6; return x / pk * 0.13   # rms normalise
def place_voice():
    S0, SL = 18.6, 2.2
    items = [('vo_A', None, None, 0.45), ('vo_B', None, None, 5.35), ('vo_C', None, None, 13.2),
             ('vo_D', 0.0, 1.72, S0 + 0 * SL + 0.12), ('vo_D', 1.74, 3.56, S0 + 1 * SL + 0.12), ('vo_D', 3.56, 4.28, S0 + 2 * SL + 0.12),
             ('vo_D', 4.28, 5.47, S0 + 3 * SL + 0.12), ('vo_D', 5.47, 6.90, S0 + 4 * SL + 0.12), ('vo_D', 6.90, 7.82, S0 + 5 * SL + 0.12),
             ('vo_D', 8.20, 9.17, S0 + 6 * SL + 0.12), ('vo_D', 9.19, 11.0, 34.12),
             ('vo_E', None, None, 36.2), ('vo_F', 0.0, 2.58, 43.0), ('vo_F', 2.58, 4.21, 49.6), ('vo_G', None, None, 54.85)]
    for nm, a, b, t in items:
        x = load(nm, a, b)
        # gentle presence + tiny doubling for ad polish
        y = x.copy(); d = int(0.028 * SR); y[d:] += x[:-d] * 0.12
        mix(VOX, y, t, 1.0, 0.0, rev=0.12)

build(); place_voice()

# ---------------- reverb ----------------
def reverb(x, rt=1.9, seed=1):
    r = np.random.RandomState(seed); n = int(rt * SR); t = np.arange(n) / SR
    ir = r.randn(n) * np.exp(-t * 3.4); ir[: int(0.012 * SR)] = 0; ir = ir / np.sqrt(np.sum(ir ** 2))
    m = 1 << int(np.ceil(np.log2(len(x) + n)))
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[: len(x)].astype(np.float32)
RV = [reverb(REV[0], 1.9, 1), reverb(REV[1], 1.9, 2)]

# ---------------- ducking & master ----------------
vox_mono = (VOX[0] + VOX[1]) / 2
w = int(0.06 * SR); env = np.sqrt(np.convolve(vox_mono ** 2, np.ones(w) / w, 'same'))
env = np.convolve(env, np.hanning(int(0.25 * SR)) / np.sum(np.hanning(int(0.25 * SR))), 'same'); env = np.clip(env / 0.12, 0, 1)
duck = 1 - 0.42 * env
out = []
for c in range(2):
    m = MUS[c] * duck * 0.62 + SFX[c] * (1 - 0.25 * env) * 0.85 + VOX[c] * 1.45 + RV[c] * 0.55
    out.append(m)
st = np.stack(out, 1)
# fade-out
fo = int(1.0 * SR); st[-fo:] *= np.linspace(1, 0, fo)[:, None]
st = np.tanh(st * 1.15) / np.tanh(1.15)
st *= 0.89 / np.max(np.abs(st))
pcm = (st * 32767).astype(np.int16)
with wave.open('audio/mix.wav', 'wb') as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR); wf.writeframes(pcm.tobytes())
print('ok', st.shape, 'peak', np.max(np.abs(st)), 'rms', np.sqrt(np.mean(st ** 2)))
