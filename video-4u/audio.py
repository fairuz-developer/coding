"""Musik dan efek suara 30 detik, disintesis dari nol (tanpa sampel, bebas hak cipta).
Waktunya mengikuti adegan di scenes.js."""
import sys
import wave
import numpy as np

SR = 48000
DUR = 30.0
N = int(SR * DUR)
rng = np.random.default_rng(7)
dry = np.zeros((N, 2))
wet = np.zeros((N, 2))  # yang dikirim ke gema


def put(t, sig, gain=1.0, pan=0.0, rev=0.2):
    i = int(t * SR)
    if i >= N:
        return
    sig = sig[: N - i]
    st = np.stack([sig * np.sqrt((1 - pan) / 2), sig * np.sqrt((1 + pan) / 2)], axis=1) * gain
    dry[i:i + len(sig)] += st
    wet[i:i + len(sig)] += st * rev


def tt(d):
    return np.arange(int(d * SR)) / SR


def env(n, a=0.01, r=0.05):
    e = np.ones(n)
    na, nr = min(int(a * SR), n), min(int(r * SR), n)
    e[:na] *= np.linspace(0, 1, na)
    e[n - nr:] *= np.linspace(1, 0, nr)
    return e


def hz(note):  # nomor MIDI
    return 440.0 * 2 ** ((note - 69) / 12)


def band(sig, lo, hi):
    f = np.fft.rfft(sig)
    fr = np.fft.rfftfreq(len(sig), 1 / SR)
    g = 1 / (1 + (lo / np.maximum(fr, 1)) ** 4) / (1 + (fr / hi) ** 4)
    return np.fft.irfft(f * g, len(sig))


def piano(note, d=1.6):
    t = tt(d)
    f = hz(note)
    s = sum(a * np.sin(2 * np.pi * f * k * (1 + 0.0004 * k * k) * t) * np.exp(-t * (2.2 + k * 1.4))
            for k, a in enumerate([1, 0.45, 0.22, 0.1, 0.05], 1))
    return s * env(len(t), 0.004, 0.08)


def bell(note, d=2.0):
    t = tt(d)
    f = hz(note)
    s = np.sin(2 * np.pi * f * t + 2.2 * np.exp(-t * 5) * np.sin(2 * np.pi * f * 3.5 * t))
    return s * np.exp(-t * 2.6) * env(len(t), 0.002, 0.1)


def pad(notes, d, attack=0.6, release=0.8, bright=0.25):
    t = tt(d)
    s = np.zeros(len(t))
    for n in notes:
        for det in (-0.09, 0.0, 0.11):
            f = hz(n + det)
            ph = rng.random() * 6.28
            s += np.sin(2 * np.pi * f * t + ph) + bright * np.sin(4 * np.pi * f * t + ph) + bright * 0.4 * np.sin(6 * np.pi * f * t + ph)
    return s / (len(notes) * 3) * env(len(t), attack, release)


def bass(note, d=0.45):
    t = tt(d)
    f = hz(note)
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)
    return s * np.exp(-t * 3) * env(len(t), 0.006, 0.05)


def kick(d=0.5, f0=130, f1=46):
    t = tt(d)
    ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 30)) / SR
    return np.sin(ph) * np.exp(-t * 9) * env(len(t), 0.001, 0.05)


def boom(d=1.8):
    t = tt(d)
    ph = 2 * np.pi * np.cumsum(34 + 60 * np.exp(-t * 7)) / SR
    return (np.sin(ph) * np.exp(-t * 2.4) + band(rng.standard_normal(len(t)), 40, 260) * np.exp(-t * 5) * 0.8) * env(len(t), 0.002, 0.2)


def hat(d=0.09, lo=7000):
    t = tt(d)
    return band(rng.standard_normal(len(t)), lo, 15000) * np.exp(-t * 55)


def clap():
    t = tt(0.25)
    e = sum(np.exp(-np.maximum(t - o, 0) * 60) * (t >= o) for o in (0, 0.012, 0.024))
    return band(rng.standard_normal(len(t)), 900, 5000) * e * 0.5


def crash(d=2.2):
    t = tt(d)
    return band(rng.standard_normal(len(t)), 3000, 14000) * np.exp(-t * 2.2) * env(len(t), 0.004, 0.3)


def whoosh(d=0.6, f0=300, f1=5000):
    n = int(d * SR)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    bl = 2048
    win = np.hanning(bl)
    for i in range(0, n - bl, bl // 4):
        k = i / n
        c = f0 * (f1 / f0) ** np.sin(np.pi * k)
        out[i:i + bl] += band(noise[i:i + bl], c * 0.7, c * 1.4) * win
    return out * np.sin(np.pi * np.linspace(0, 1, n)) ** 2 * 0.5


def riser(d):
    t = tt(d)
    k = t / d
    ph = 2 * np.pi * np.cumsum(180 * 2 ** (k * 3)) / SR
    noise = band(rng.standard_normal(len(t)), 2500, 12000)
    return (np.sin(ph) * 0.25 + noise * 0.35) * k ** 2.5 * env(len(t), 0.1, 0.02)


def blip(f, d=0.07):
    t = tt(d)
    return np.sin(2 * np.pi * f * t) * env(len(t), 0.003, d * 0.6)


# ---------- 0 - 3.9  senja: piano lembut ----------
put(0.0, pad([45, 52, 57, 60], 2.3, 1.0, 0.8), 0.16, rev=0.5)
put(1.95, pad([41, 48, 57, 60], 2.2, 0.6, 0.6), 0.16, rev=0.5)
for i, n in enumerate([69, 72, 76, 71, 69, 72, 77, 76]):
    put(0.15 + i * 0.47, piano(n), 0.20, pan=(-0.3 if i % 2 else 0.3), rev=0.55)
put(1.6, blip(880, 0.09), 0.14)
put(1.66, blip(1320, 0.1), 0.12)
for i in range(14):  # ketikan
    put(1.9 + i * 0.079, hat(0.025, 2500), 0.10 + 0.03 * rng.random(), pan=0.3, rev=0.05)

# ---------- 3.9 - 6.7  pesan gagal ----------
put(3.65, whoosh(0.55, 200, 2500), 0.20)
put(3.9, pad([38, 45, 50, 53], 2.9, 0.3, 0.7, 0.08), 0.20, rev=0.6)
for i, f in enumerate([988, 831, 698, 587]):  # sinyal turun satu per satu
    put(4.02 + i * 0.19, blip(f), 0.11, rev=0.3)
for k in (0.0, 0.16):
    t = tt(0.13)
    put(4.65 + k, band(np.sign(np.sin(2 * np.pi * 155 * t)), 80, 1800) * env(len(t), 0.004, 0.02), 0.17, rev=0.2)
put(4.66, boom(), 0.40, rev=0.4)
for t0 in (5.3, 6.15):  # detak jantung
    put(t0, kick(0.4, 80, 40), 0.34)
    put(t0 + 0.22, kick(0.4, 70, 38), 0.24)
for i, n in enumerate([74, 72, 69]):
    put(5.1 + i * 0.5, piano(n, 2.2), 0.15, rev=0.8)

# ---------- 6.7 - 11.8  kurir datang, membangun ----------
put(6.45, whoosh(0.55, 400, 7000), 0.45)
put(6.95, whoosh(1.2, 250, 6000), 0.45, pan=0.4)
ost = [57, 57, 64, 57, 60, 57, 64, 62]
for i in range(20):
    t0 = 6.75 + i * 0.25
    g = 0.10 + 0.08 * i / 20
    put(t0, piano(ost[i % 8], 0.5), g, pan=0.25 * (-1) ** i, rev=0.25)
    put(t0, bass(33 if i < 8 else 29 if i < 16 else 31, 0.24), 0.22)
    if i % 2 == 0:
        put(t0, kick(), 0.34 + 0.01 * i)
    put(t0 + 0.125, hat(), 0.05 + 0.004 * i, pan=-0.3)
put(8.02, boom(), 0.62, rev=0.35)
put(8.02, crash(1.8), 0.16, rev=0.4)
put(8.05, pad([57, 64, 69, 72], 2.0, 0.05, 0.7, 0.4), 0.22, rev=0.5)
put(9.3, whoosh(0.45, 500, 8000), 0.3)
put(9.5, riser(2.3), 0.48, rev=0.3)
put(9.5, pad([55, 62, 67, 71], 2.3, 1.2, 0.05, 0.4), 0.2, rev=0.4)
for i in range(16):  # kilau bola sinyal makin rapat
    put(9.9 + 1.85 * (i / 16) ** 0.75, bell(79 + [0, 2, 4, 7, 9][i % 5] + 12 * (i // 10), 0.5), 0.035 + 0.003 * i, pan=rng.uniform(-0.6, 0.6), rev=0.6)

# ---------- 11.8 - 14.6  warna kembali ----------
put(11.8, boom(), 0.68, rev=0.4)
put(11.8, crash(2.6), 0.26, rev=0.5)
prog = [(11.8, [48, 60, 64, 67, 74], 36), (12.8, [53, 60, 65, 69, 72], 41), (13.8, [55, 62, 67, 71, 74], 43)]
for t0, ch, root in prog:
    put(t0, pad(ch, 1.15, 0.05, 0.25, 0.45), 0.34, rev=0.45)
    for k in range(2):
        put(t0 + k * 0.5, kick(), 0.5)
        put(t0 + k * 0.5 + 0.25, clap(), 0.20 if k else 0.14)
        put(t0 + k * 0.5, bass(root), 0.30)
        put(t0 + k * 0.5 + 0.25, bass(root + 12, 0.2), 0.18)
for i, n in enumerate([76, 79, 84, 88, 86, 84, 81, 84, 89, 88, 86, 91]):
    put(11.85 + i * 0.23, bell(n, 1.2), 0.11, pan=0.5 * np.sin(i), rev=0.6)
put(12.95, blip(1175, 0.08), 0.17)
put(13.06, blip(1568, 0.14), 0.17, rev=0.3)

# ---------- 14.6 - 18.6  di rumah, hangat ----------
put(14.45, whoosh(0.6, 250, 2500), 0.16)
for t0, ch in [(14.6, [41, 53, 57, 60, 64]), (15.6, [40, 52, 55, 60, 67]), (16.6, [38, 50, 57, 60, 65]), (17.6, [43, 50, 55, 59, 62])]:
    put(t0, pad(ch, 1.25, 0.25, 0.4, 0.15), 0.24, rev=0.55)
for i, n in enumerate([84, 81, 79, 76, 79, 81, 84, 86, 88, 86, 84, 83]):
    put(14.75 + i * 0.32, bell(n, 1.6), 0.085, pan=0.3 * (-1) ** i, rev=0.7)
    put(14.75 + i * 0.32, piano(n - 12, 1.4), 0.07, rev=0.5)
put(15.3, blip(1319, 0.09), 0.16)
put(15.4, blip(1760, 0.16), 0.15, rev=0.4)

# ---------- 18.6 - 25.6  layanan & harga: ritme ringan ----------
put(18.3, whoosh(0.6, 400, 8000), 0.36)
chords = [([60, 64, 67], 36), ([57, 60, 64], 33), ([53, 57, 60], 41), ([55, 59, 62], 43)]
for i in range(14):  # ketukan 0,5 detik = 120 BPM
    t0 = 18.6 + i * 0.5
    ch, root = chords[(i // 4) % 4]
    put(t0, kick(), 0.40)
    put(t0 + 0.25, hat(), 0.09, pan=0.3)
    put(t0 + 0.375, hat(), 0.05, pan=-0.3)
    if i % 2:
        put(t0, clap(), 0.20, rev=0.3)
    put(t0, bass(root, 0.3), 0.26)
    put(t0 + 0.25, bass(root + 12, 0.18), 0.14)
    for k, n in enumerate(ch):
        put(t0 + 0.25, piano(n + 12, 0.45), 0.07, pan=(k - 1) * 0.4, rev=0.3)
    put(t0, piano(ch[i % 3] + 24, 0.6), 0.075, pan=0.2, rev=0.4)
put(18.6, pad([60, 64, 67], 7.0, 0.5, 0.6, 0.1), 0.09, rev=0.4)
for i, t0 in enumerate([18.88, 19.10, 19.32]):
    put(t0, bell(84 + i * 4, 0.7), 0.13, pan=(i - 1) * 0.4, rev=0.4)
put(20.75, whoosh(0.55, 500, 7000), 0.36)
for i in range(11):
    put(21.42 + i * 0.055, blip(1400 + i * 90, 0.035), 0.075, pan=-0.3 + i * 0.06, rev=0.2)

# ---------- 25.6 - 30  penutup ----------
put(25.2, riser(0.45), 0.25)
put(25.3, whoosh(0.7, 300, 6000), 0.34)
put(25.65, boom(), 0.55, rev=0.45)
put(25.65, crash(2.8), 0.2, rev=0.6)
put(25.65, pad([48, 55, 60, 64, 67, 74], 4.35, 0.05, 1.6, 0.3), 0.34, rev=0.55)
put(25.65, bass(36, 1.6), 0.3)
for i, n in enumerate([72, 76, 79, 84, 88]):
    put(25.75 + i * 0.11, bell(n, 2.4), 0.12, pan=(i - 2) * 0.25, rev=0.7)
for i, t0 in enumerate([26.4, 26.55]):
    put(t0, blip(988 + 330 * i, 0.09), 0.14, rev=0.3)
for i, n in enumerate([76, 79, 84, 83, 79, 84]):
    put(26.9 + i * 0.4, piano(n, 1.8), 0.14, pan=0.25 * (-1) ** i, rev=0.6)
put(29.1, bell(96, 0.9), 0.09, rev=0.8)

# ---------- gema, gabung, simpan ----------
ir_t = tt(1.9)
for ch in range(2):
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 3.4)
    ir = band(ir, 250, 7000)
    ir /= np.sqrt(np.sum(ir ** 2))
    size = N + len(ir)
    conv = np.fft.irfft(np.fft.rfft(wet[:, ch], size) * np.fft.rfft(ir, size), size)[:N]
    dry[:, ch] += conv * 0.5
mix = np.tanh(dry * 1.15)
fade = np.ones(N)
nf = int(0.7 * SR)
fade[-nf:] = np.linspace(1, 0, nf)
mix *= fade[:, None]
mix *= 0.89 / np.max(np.abs(mix))
out = sys.argv[1] if len(sys.argv) > 1 else 'audio.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('audio:', out, 'peak', round(float(np.max(np.abs(mix))), 2))
