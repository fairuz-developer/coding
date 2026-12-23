# Synth instruments (shared with the first ad), retimed. Generated from ../audio.py
import numpy as np, subprocess, wave, sys
SR = 44100
DUR = 39.2
N = int(DUR * SR)
rs = np.random.RandomState(7)
BEAT = 60 / 128
T0 = 24.3  # the drop: the logo lands
def beat(k): return T0 + (k - 52) * BEAT   # beat grid aligned to the drop, starting just before 0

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

