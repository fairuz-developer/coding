"""Musik dan efek suara 30 detik (disintesis dari nol, tanpa sampel) plus campuran dialog.
Waktunya mengikuti adegan di scenes.js; jadwal suara ada di dialog.py."""
import sys
import wave
import numpy as np

import dialog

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


# waktu mulai tiap adegan, sama dengan SHOTS di scenes.js
S1, S2, S3, S4, S5, S6, S7, S8, S9, S10 = 0.0, 3.2, 6.4, 9.7, 11.3, 14.0, 17.4, 19.9, 22.4, 26.2

# ---------- 1. senja: piano lembut ----------
put(0.0, pad([45, 52, 57, 60], 1.9, 0.9, 0.7), 0.16, rev=0.5)
put(1.5, pad([41, 48, 57, 60], 2.0, 0.6, 0.6), 0.16, rev=0.5)
for i, n in enumerate([69, 72, 76, 71, 69, 72, 76]):
    put(0.15 + i * 0.44, piano(n), 0.20, pan=(-0.3 if i % 2 else 0.3), rev=0.55)
put(0.98, blip(880, 0.09), 0.12)
put(1.04, blip(1320, 0.1), 0.10)
for i in range(15):  # ketikan
    put(1.2 + i * 0.087, hat(0.025, 2500), 0.09 + 0.03 * rng.random(), pan=0.3, rev=0.05)

# ---------- 2. pesan gagal ----------
put(S2 - 0.25, whoosh(0.55, 200, 2500), 0.20)
put(S2, pad([38, 45, 50, 53], S3 - S2 + 0.2, 0.3, 0.7, 0.08), 0.20, rev=0.6)
for i, f in enumerate([988, 831, 698, 587]):  # sinyal turun satu per satu
    put(S2 + 0.12 + i * 0.19, blip(f), 0.11, rev=0.3)
for k in (0.0, 0.16):
    t = tt(0.13)
    put(S2 + 0.75 + k, band(np.sign(np.sin(2 * np.pi * 155 * t)), 80, 1800) * env(len(t), 0.004, 0.02), 0.17, rev=0.2)
put(S2 + 0.76, boom(), 0.40, rev=0.4)
for t0 in (S2 + 1.4, S2 + 2.25):  # detak jantung
    put(t0, kick(0.4, 80, 40), 0.34)
    put(t0 + 0.22, kick(0.4, 70, 38), 0.24)
for i, n in enumerate([74, 72, 69]):
    put(S2 + 1.2 + i * 0.5, piano(n, 2.2), 0.15, rev=0.8)

# ---------- 3-4. kurir datang, membangun ----------
put(S3 - 0.25, whoosh(0.55, 400, 7000), 0.45)
put(S3 + 0.25, whoosh(1.2, 250, 6000), 0.45, pan=0.4)
ost = [57, 57, 64, 57, 60, 57, 64, 62]
steps = int((S5 - S3 - 0.1) / 0.25)
for i in range(steps):
    t0 = S3 + 0.05 + i * 0.25
    g = 0.10 + 0.08 * i / steps
    put(t0, piano(ost[i % 8], 0.5), g, pan=0.25 * (-1) ** i, rev=0.25)
    put(t0, bass(33 if i < 8 else 29 if i < 16 else 31, 0.24), 0.22)
    if i % 2 == 0:
        put(t0, kick(), 0.34 + 0.01 * i)
    put(t0 + 0.125, hat(), 0.05 + 0.004 * i, pan=-0.3)
put(S3 + 1.3, boom(), 0.58, rev=0.35)
put(S3 + 1.3, crash(1.8), 0.14, rev=0.4)
put(S3 + 1.33, pad([57, 64, 69, 72], 2.0, 0.05, 0.7, 0.4), 0.22, rev=0.5)
put(S4 - 0.2, whoosh(0.45, 500, 8000), 0.3)
put(S4, riser(S5 - S4), 0.48, rev=0.3)
put(S4, pad([55, 62, 67, 71], S5 - S4, 0.8, 0.05, 0.4), 0.2, rev=0.4)
for i in range(16):  # kilau bola sinyal makin rapat
    put(S4 + 0.2 + (S5 - S4 - 0.25) * (i / 16) ** 0.75, bell(79 + [0, 2, 4, 7, 9][i % 5] + 12 * (i // 10), 0.5), 0.035 + 0.003 * i, pan=rng.uniform(-0.6, 0.6), rev=0.6)

# ---------- 5. warna kembali ----------
put(S5, boom(), 0.68, rev=0.4)
put(S5, crash(2.6), 0.26, rev=0.5)
prog = [(S5, [48, 60, 64, 67, 74], 36), (S5 + 0.9, [53, 60, 65, 69, 72], 41), (S5 + 1.8, [55, 62, 67, 71, 74], 43)]
for t0, ch, root in prog:
    put(t0, pad(ch, 1.05, 0.05, 0.25, 0.45), 0.34, rev=0.45)
    for k in range(2):
        put(t0 + k * 0.45, kick(), 0.5)
        put(t0 + k * 0.45 + 0.225, clap(), 0.20 if k else 0.14)
        put(t0 + k * 0.45, bass(root), 0.30)
        put(t0 + k * 0.45 + 0.225, bass(root + 12, 0.2), 0.18)
for i, n in enumerate([76, 79, 84, 88, 86, 84, 81, 84, 89, 88, 86, 91]):
    put(S5 + 0.05 + i * 0.21, bell(n, 1.2), 0.11, pan=0.5 * np.sin(i), rev=0.6)
put(S5 + 1.5, blip(1175, 0.08), 0.17)
put(S5 + 1.61, blip(1568, 0.14), 0.17, rev=0.3)

# ---------- 6-7. di rumah, hangat ----------
put(S6 - 0.15, whoosh(0.6, 250, 2500), 0.16)
warm = [[41, 53, 57, 60, 64], [40, 52, 55, 60, 67], [38, 50, 57, 60, 65], [43, 50, 55, 59, 62]]
span = (S8 - S6) / 5
for i in range(5):
    put(S6 + i * span, pad(warm[i % 4], span + 0.3, 0.25, 0.4, 0.15), 0.24, rev=0.55)
tune = [84, 81, 79, 76, 79, 81, 84, 86, 88, 86, 84, 83, 79, 81, 84, 88, 86]
for i, n in enumerate(tune):
    put(S6 + 0.15 + i * 0.33, bell(n, 1.6), 0.085, pan=0.3 * (-1) ** i, rev=0.7)
    put(S6 + 0.15 + i * 0.33, piano(n - 12, 1.4), 0.07, rev=0.5)
put(S6 + 0.55, blip(1319, 0.09), 0.16)
put(S6 + 0.65, blip(1760, 0.16), 0.15, rev=0.4)

# ---------- 8-9. layanan & harga: ritme ringan ----------
put(S8 - 0.3, whoosh(0.6, 400, 8000), 0.36)
chords = [([60, 64, 67], 36), ([57, 60, 64], 33), ([53, 57, 60], 41), ([55, 59, 62], 43)]
for i in range(int((S10 - S8) / 0.5)):  # ketukan 0,5 detik = 120 BPM
    t0 = S8 + i * 0.5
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
put(S8, pad([60, 64, 67], S10 - S8, 0.5, 0.6, 0.1), 0.09, rev=0.4)
for i in range(3):
    put(S8 + 0.28 + i * 0.22, bell(84 + i * 4, 0.7), 0.13, pan=(i - 1) * 0.4, rev=0.4)
put(S9 - 0.25, whoosh(0.55, 500, 7000), 0.36)
for i in range(11):
    put(S9 + 0.22 + i * 0.035, blip(1400 + i * 90, 0.035), 0.075, pan=-0.3 + i * 0.06, rev=0.2)

# ---------- 10. penutup ----------
put(S10 - 0.4, riser(0.45), 0.25)
put(S10 - 0.3, whoosh(0.7, 300, 6000), 0.34)
put(S10 + 0.05, boom(), 0.55, rev=0.45)
put(S10 + 0.05, crash(2.8), 0.2, rev=0.6)
put(S10 + 0.05, pad([48, 55, 60, 64, 67, 74], DUR - S10 - 0.05, 0.05, 1.6, 0.3), 0.34, rev=0.55)
put(S10 + 0.05, bass(36, 1.6), 0.3)
for i, n in enumerate([72, 76, 79, 84, 88]):
    put(S10 + 0.15 + i * 0.11, bell(n, 2.4), 0.12, pan=(i - 2) * 0.25, rev=0.7)
for i, t0 in enumerate([S10 + 0.8, S10 + 0.95]):
    put(t0, blip(988 + 330 * i, 0.09), 0.14, rev=0.3)
for i, n in enumerate([76, 79, 84, 83, 79, 84]):
    put(S10 + 1.3 + i * 0.36, piano(n, 1.8), 0.14, pan=0.25 * (-1) ** i, rev=0.6)
put(29.3, bell(96, 0.7), 0.09, rev=0.8)

# ---------- gema musik ----------
ir_t = tt(1.9)
irs = []
for ch in range(2):
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 3.4)
    ir = band(ir, 250, 7000)
    ir /= np.sqrt(np.sum(ir ** 2))
    irs.append(ir)


def reverb(sig, ir):
    size = N + len(ir)
    return np.fft.irfft(np.fft.rfft(sig, size) * np.fft.rfft(ir, size), size)[:N]


for ch in range(2):
    dry[:, ch] += reverb(wet[:, ch], irs[ch]) * 0.5
music = np.tanh(dry * 1.15)

# ---------- dialog ----------
voice = np.zeros(N)
for line in dialog.LINES:
    sig = dialog.load(line)
    i = int(line['t'] * SR)
    voice[i:i + len(sig)] += sig[: N - i]

# musik mengecil saat ada yang bicara (turun cepat, naik pelan)
hop = SR // 200
level = np.array([np.sqrt(np.mean(voice[i:i + hop] ** 2)) for i in range(0, N, hop)])
talking = (level > 0.012).astype(float)
ahead = 16  # 80 ms: musik sudah turun sebelum kata pertama
talking = np.array([talking[max(0, i - 36): i + ahead].max() for i in range(len(talking))])
talking = np.convolve(talking, np.hanning(41) / np.hanning(41).sum(), mode='same')
duck = np.interp(np.arange(N), np.arange(len(talking)) * hop + hop / 2, talking)
music *= (1 - 0.66 * duck)[:, None]

mix = music + np.stack([voice + reverb(voice, irs[ch]) * 0.07 for ch in range(2)], axis=1) * 1.05

on = duck > 0.99
rms = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)))
print(f'saat dialog: suara {rms(voice[on]):.1f} dB, musik {rms(music[on]):.1f} dB')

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
