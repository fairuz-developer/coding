"""Soundtrack for 'Kuota Sekarat': synthesized music + SFX, with the recorded dialogue on top."""
import subprocess, wave
import numpy as np
from synth import *

def beep(d=0.1, f=988, vol=1.0):
    t = tt(d); return np.sin(2 * np.pi * f * t) * np.minimum(1, t * 300) * np.minimum(1, (d - t) * 300) * vol * 0.45
def buzz(d=0.35, vol=1.0):
    t = tt(d); return np.sign(np.sin(2 * np.pi * 150 * t)) * np.exp(-t * 4) * vol * 0.22
def violin(m, d, vol=1.0):
    t = tt(d); f = midi(m) * (1 + 0.012 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t * 3))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = sum(np.sin(ph * k) / k ** 1.5 for k in range(1, 8))
    return s * np.minimum(1, t * 7) * np.minimum(1, (d - t) * 6) * vol * 0.16
def boing(vol=1.0):
    t = tt(0.4); f = 190 + 260 * np.exp(-t * 7) * np.sin(2 * np.pi * 13 * t) + t * 300
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8) * vol * 0.4
def drop_tear(vol=1.0):
    t = tt(0.14); f = 500 + 6000 * t; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.14) * vol * 0.25
def cricket(vol=1.0):
    t = tt(0.3); return np.sin(2 * np.pi * 4200 * t) * (np.sin(2 * np.pi * 34 * t) > 0) * np.sin(np.pi * t / 0.3) * vol * 0.12
def flutter(d, vol=1.0):
    t = tt(d); return band_noise(d, 900, 1600, 0.6, 33) * np.maximum(0, np.sin(2 * np.pi * 17 * t)) ** 2 * vol * 1.4
def scratch(vol=1.0):
    t = tt(0.45); f = 900 * np.abs(np.sin(2 * np.pi * 4.4 * t)) + 120
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5 + band_noise(0.45, 2500, 700, 0.7, 41) * 1.6
    return s * np.exp(-t * 4) * vol * 0.7
def horn(vol=1.0):
    t = tt(0.16); s = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (415, 523)) * 0.5
    return s * np.minimum(1, t * 200) * np.minimum(1, (0.16 - t) * 100) * vol * 0.2
def msg_in(t0, mine):
    mix(SFX, ping(1568 if mine else 1047, 1, 0.3), t0, 0.55, 0.3 if mine else -0.3, rev=0.15)
    mix(SFX, ping(2093 if mine else 1568, 1, 0.35), t0 + 0.07, 0.45, 0.3 if mine else -0.3, rev=0.15)

# 1 · HOOK: a dying data plan on a hospital monitor
mix(SFX, boom(1.4, 2.0), 0.0, 0.95, 0, rev=0.4)
mix(SFX, zap(0.8, 0.5, 3), 0.0, 0.5)
mix(MUS, pad([midi(33), midi(39), midi(45)], 2.4, 1.7), 0.05, 0.8, 0, rev=0.5)
for b in (0.18, 0.72, 1.26, 1.74, 2.1):
    mix(SFX, beep(0.11), b + 0.06, 0.8, 0.15, rev=0.1); mix(SFX, kick(0.6), b, 0.55)
mix(SFX, pop(1), 0.45, 0.7); mix(SFX, boom(0.4, 0.7), 0.79, 0.6)
mix(SFX, beep(1.35, 988), 2.42, 0.55, 0.15, rev=0.1)
mix(SFX, boom(1.3, 1.6), 2.39, 0.9, 0, rev=0.4)
mix(SFX, whoosh(0.5, True, 1.0, 9), 3.62, 0.8)

# 2 · LOST: tiptoe groove that then stalls like a bad connection
for i in range(18):
    ts = 4.05 + i * BEAT / 2
    if ts < 8.3:
        m = [57, 64, 60, 64, 53, 60, 57, 60][i % 8]
        mix(MUS, pluck(midi(m), 0.3, 1.5), ts, 0.8, -0.3 if i % 2 else 0.3, rev=0.25)
        if i % 4 == 0: mix(MUS, bass(midi(33 if (i // 4) % 2 == 0 else 29), 0.45), ts, 0.8); mix(MUS, kick(0.6), ts, 0.5)
        if i % 4 == 2: mix(MUS, hat(False), ts, 0.4, 0.2)
mix(SFX, whoosh(1.6, False, 1.0, 12), 4.35, 0.45, -0.3)
mix(SFX, horn(), 5.0, 0.35, -0.4)
mix(SFX, pop(1), 6.35, 0.8, -0.4); mix(SFX, pop(1), 7.8, 0.8, 0.4)
for i in range(10):  # stuck / buffering stutter
    mix(SFX, beep(0.05, 660 - i * 28), 8.3 + i * 0.1, 0.55 - i * 0.03, (-1) ** i * 0.4, rev=0.2)
mix(SFX, buzz(0.4), 8.46, 0.9)
mix(SFX, whoosh(0.5, False, 1.0, 13), 9.3, 0.6)

# 3 · BROKE: melodramatic violin
for m, ts, d in ((76, 9.7, 0.9), (74, 10.6, 0.9), (72, 11.5, 0.7), (71, 12.2, 0.65), (69, 13.2, 1.35)):
    mix(MUS, violin(m, d), ts, 0.9, -0.15, rev=0.7)
mix(MUS, pad([midi(45), midi(48), midi(52)], 4.9, 0.9), 9.6, 0.7, 0, rev=0.6)
for i in range(9): mix(SFX, drop_tear(), 10.1 + i * 0.47, 0.5, (-1) ** i * 0.6, rev=0.3)
mix(SFX, flutter(1.3), 11.55, 0.55, 0.3)
mix(SFX, cricket(), 11.7, 0.9, 0.5); mix(SFX, cricket(), 12.2, 0.9, 0.5)
mix(SFX, boom(1.2, 1.3), 12.87, 0.85, 0, rev=0.3); mix(SFX, buzz(0.3), 12.87, 0.6)

# 4 · EUREKA
for ch in MUS: ch[int(14.55 * SR):int(14.95 * SR)] = 0
mix(SFX, scratch(), 14.55, 0.85)
mix(SFX, chime(midi(93), 1, 1.4), 15.0, 0.85, 0, rev=0.5); mix(SFX, chime(midi(100), 1, 1.0), 15.08, 0.5, 0.2, rev=0.5)
mix(SFX, riser(1.45, 1.0, 21), 15.02, 0.6)
mix(SFX, boom(1.7, 2.8), 16.47, 0.95, 0, rev=0.5); mix(SFX, zap(0.8, 0.8, 2), 16.48, 0.55, 0.2)
for j, f in enumerate([880, 1318, 1760, 2093, 2637]): mix(SFX, chime(f, 0.8, 1.6), 16.55 + j * 0.06, 0.45, -0.5 + 0.25 * j, rev=0.6)
mix(SFX, boom(0.6, 0.9), 16.79, 0.6)

# 5-7 · the groove: solved, paid, back online
drums(16.47, 36.9, True, True, 0.9)
bassline(16.47, 36.9, 0.95)
arps(16.47, 36.9, 0.6, 12, 0.25)
pads(16.47, 36.9, 1.0)
mix(SFX, whoosh(0.6, True, 1.0, 40), 17.95, 0.6)
for t0, mine in ((18.5, True), (19.7, False), (21.4, True), (22.35, False), (25.0, False)): msg_in(t0, mine)
for a, b in ((19.05, 19.7), (21.75, 22.35), (24.35, 25.0)):
    for i in range(int((b - a) / 0.13)): mix(SFX, tick(), a + i * 0.13, 0.22)
for t0 in (20.32, 23.36): mix(SFX, whoosh(0.3, True, 1, int(t0)), t0 - 0.2, 0.55); mix(SFX, boom(0.6, 0.9), t0, 0.65)
mix(SFX, chime(midi(88), 1, 1.2), 23.9, 0.7, 0, rev=0.4); mix(SFX, chime(midi(95), 1, 1.2), 24.02, 0.6, 0.2, rev=0.4)

mix(SFX, reverse_swell(0.45, 1.0, 5), 25.55, 0.6)
mix(SFX, boom(1.5, 2.2), 26.0, 0.9, 0, rev=0.4)
mix(SFX, riser(1.45, 0.8, 55), 26.35, 0.45)
for i in range(12): mix(SFX, tick(1.0), 26.4 + i * 0.12, 0.3 + i * 0.02)
for j, m in enumerate((81, 85, 88, 93)): mix(SFX, chime(midi(m), 1, 1.6), 27.3 + j * 0.07, 0.55, -0.4 + 0.27 * j, rev=0.5)
for b in (26.6, 27.2, 27.8, 28.4, 29.0, 29.6): mix(SFX, beep(0.08, 1319), b + 0.06, 0.45, 0.1, rev=0.1)
for b in (26.25, 27.3, 28.35, 29.4): mix(SFX, boing(), b, 0.6)
for i in range(14): mix(SFX, pop(0.7), 26.36 + i * 0.028, 0.45, -0.8 + 1.6 * ((i * 0.37) % 1))
mix(SFX, horn(), 28.0, 0.8, 0.4); mix(SFX, horn(), 28.22, 0.8, 0.4)

mix(SFX, whoosh(0.55, True, 1.0, 61), 29.85, 0.8)
mix(SFX, boom(1.4, 2.4), 30.3, 0.9, 0, rev=0.5)
for j, f in enumerate([1318, 1760, 2637]): mix(SFX, chime(f, 0.8, 1.8), 30.35 + j * 0.07, 0.4, -0.3 + 0.3 * j, rev=0.6)
for t0 in (31.3, 31.55, 31.9, 32.2): mix(SFX, whoosh(0.3, True, 1, int(t0 * 10)), t0 - 0.15, 0.45); mix(SFX, pop(1), t0 + 0.08, 0.55)
mix(SFX, pop(1), 32.8, 0.9); mix(SFX, chime(midi(93), 1, 1.0), 32.85, 0.45, 0.2, rev=0.4)
mix(SFX, boom(0.9, 1.0), 36.9, 0.8, 0, rev=0.6)
mix(MUS, pad([midi(57), midi(60), midi(64), midi(69)], 0.7, 1.7), 36.85, 1.0, 0, rev=0.8)
mix(SFX, chime(midi(93), 1, 2.0), 36.9, 0.6, 0, rev=0.8)

# ---------------- dialogue ----------------
def voice(name, at, gain=1.0):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'audio/{name}.mp3', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], capture_output=True, check=True)
    x = np.frombuffer(p.stdout, np.float32).copy(); x -= np.mean(x)
    x *= 0.13 / (np.sqrt(np.mean(x ** 2)) + 1e-6)
    n = min(int(0.012 * SR), len(x) // 4); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    mix(VOX, x, at, gain, 0.0, rev=0.08)

for name, at in (('u1', 0.15), ('u2', 4.15), ('u3', 9.75), ('u4', 14.95), ('n1', 18.4), ('n2', 30.55)):
    voice(name, at, 1.08 if name.startswith('u') else 1.0)

# ---------------- reverb, ducking, master ----------------
def reverb(x, rt=1.5, seed=1):
    r = np.random.RandomState(seed); n = int(rt * SR); t = np.arange(n) / SR
    ir = r.randn(n) * np.exp(-t * 4.2); ir[: int(0.012 * SR)] = 0; ir /= np.sqrt(np.sum(ir ** 2))
    m = 1 << int(np.ceil(np.log2(len(x) + n)))
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[: len(x)].astype(np.float32)
RV = [reverb(REV[0], seed=1), reverb(REV[1], seed=2)]
mono = (VOX[0] + VOX[1]) / 2
w = int(0.06 * SR); env = np.sqrt(np.convolve(mono ** 2, np.ones(w) / w, 'same'))
h = np.hanning(int(0.25 * SR)); env = np.clip(np.convolve(env, h / h.sum(), 'same') / 0.11, 0, 1)
st = np.stack([MUS[c] * (1 - 0.55 * env) * 0.55 + SFX[c] * (1 - 0.35 * env) * 0.75 + VOX[c] * 1.6 + RV[c] * 0.45 for c in range(2)], 1)
fo = int(0.35 * SR); st[-fo:] *= np.linspace(1, 0, fo)[:, None]
st = np.tanh(st * 1.15) / np.tanh(1.15)
st *= 0.89 / np.max(np.abs(st))
with wave.open('audio/mix.wav', 'wb') as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR); wf.writeframes((st * 32767).astype(np.int16).tobytes())
print('ok', len(st) / SR, 's  rms', float(np.sqrt(np.mean(st ** 2))))
