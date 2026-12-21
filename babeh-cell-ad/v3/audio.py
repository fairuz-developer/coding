"""Soundtrack for 'Emak Mau Ngomong Penting': synthesized music + SFX, with the recorded dialogue on top."""
import subprocess, wave
import numpy as np
from synth import *

def ringback(d=0.5, vol=1.0):
    t = tt(d); return (np.sin(2 * np.pi * 425 * t) + np.sin(2 * np.pi * 450 * t)) * np.minimum(1, t * 80) * np.minimum(1, (d - t) * 80) * vol * 0.12
def digi(t0, n=14, step=0.045, vol=1.0, seed=1):
    r = np.random.RandomState(seed)
    for i in range(n):
        f = float(r.uniform(180, 3200)); t = tt(step * 0.8)
        mix(SFX, np.sign(np.sin(2 * np.pi * f * t)) * 0.16 * vol, t0 + i * step, 1.0, float(r.uniform(-0.6, 0.6)))
def buzz(d=0.35, vol=1.0):
    t = tt(d); return np.sign(np.sin(2 * np.pi * 150 * t)) * np.exp(-t * 4) * vol * 0.22
def down(d=0.6, vol=1.0):  # connection dropping
    t = tt(d); f = 900 * (0.12 ** (t / d)); return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.minimum(1, (d - t) * 9) * vol * 0.14
def boing(vol=1.0):
    t = tt(0.4); f = 190 + 260 * np.exp(-t * 7) * np.sin(2 * np.pi * 13 * t) + t * 300
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8) * vol * 0.4
def thunder(vol=1.0, seed=2):
    d = 1.4; t = tt(d)
    return (band_noise(d, 2600, 90, 1.3, seed) * np.exp(-t * 2.6) * 3.0 + hp_noise(d, 2000, seed) * np.exp(-t * 18) * 1.5) * vol
def organ(notes, d, vol=1.0):
    t = tt(d); s = sum(np.sin(2 * np.pi * midi(n) * k * t) / k for n in notes for k in (1, 2, 4))
    return s * np.minimum(1, t * 20) * np.minimum(1, (d - t) * 8) * vol * 0.05
def cricket(vol=1.0):
    t = tt(0.3); return np.sin(2 * np.pi * 4200 * t) * (np.sin(2 * np.pi * 34 * t) > 0) * np.sin(np.pi * t / 0.3) * vol * 0.12
def msg(t0, mine):
    mix(SFX, ping(1568 if mine else 1047, 1, 0.3), t0, 0.5, 0.3 if mine else -0.3, rev=0.15)
    mix(SFX, ping(2093 if mine else 1568, 1, 0.35), t0 + 0.07, 0.42, 0.3 if mine else -0.3, rev=0.15)

# 1 · HOOK: a warm call that snaps
mix(SFX, pop(1), 0.02, 0.9); mix(SFX, chime(midi(88), 1, 0.9), 0.03, 0.5, 0, rev=0.4)
mix(MUS, pad([midi(57), midi(61), midi(64)], 2.75, 1.3), 0.0, 0.8, 0, rev=0.6)
for i, m in enumerate((69, 73, 76, 73, 71, 74, 78, 81)):
    mix(MUS, pluck(midi(m), 0.4, 1.3), 0.15 + i * 0.32, 0.55, -0.3 + 0.08 * i, rev=0.4)
for ch in MUS: ch[int(2.75 * SR):int(3.7 * SR)] = 0
digi(2.75, 16, 0.04, 1.0, 3); mix(SFX, down(0.55), 2.78, 0.9)
mix(SFX, boom(1.2, 1.8), 2.98, 0.95, 0, rev=0.4); mix(SFX, buzz(0.4), 3.0, 0.8)

# 2 · PANIC: scrambling groove
mix(SFX, whoosh(0.35, True, 1.0, 9), 3.55, 0.7)
for i in range(32):
    ts = 3.75 + i * BEAT / 3
    if ts >= 8.5: break
    mix(MUS, pluck(midi([57, 60, 63, 66][i % 4] + (12 if i % 8 > 3 else 0)), 0.18, 1.3), ts, 0.7, -0.4 if i % 2 else 0.4, rev=0.2)
    if i % 3 == 0: mix(MUS, kick(0.7), ts, 0.55); mix(MUS, bass(midi(33 + (i // 12) % 2), 0.4), ts, 0.8)
    if i % 3 == 2: mix(MUS, hat(False), ts, 0.45, 0.2)
mix(SFX, boom(0.5, 0.8), 3.83, 0.6); mix(SFX, boom(0.5, 0.8), 4.63, 0.55)
mix(SFX, zap(0.7, 0.6, 5), 5.3, 0.45); mix(SFX, buzz(0.35), 5.45, 0.7)
mix(SFX, boom(0.8, 1.2), 6.07, 0.7, 0, rev=0.3)
mix(SFX, whoosh(0.4, True, 1.0, 12), 7.18, 0.7)
for i in range(4): mix(SFX, boing(), 7.35 + i * 0.45, 0.35, (-1) ** i * 0.4)
for i in range(6): mix(SFX, ping(880 + i * 90, 1, 0.12), 7.5 + i * 0.17, 0.3, 0.2)

# 3 · IMAGINATION: storm and doom
for ch in MUS: ch[int(8.6 * SR):int(8.8 * SR)] = 0
mix(SFX, reverse_swell(0.4, 1.0, 4), 8.3, 0.6)
for at, v in ((9.05, 0.7), (9.8, 0.45), (10.6, 0.55)): mix(SFX, thunder(), at, v, 0.3 if at > 9.5 else -0.3, rev=0.4)
mix(MUS, organ([45, 48, 51], 2.3), 8.75, 1.0, 0, rev=0.6); mix(MUS, organ([44, 47, 50], 1.5), 11.1, 1.2, 0, rev=0.6)
mix(SFX, thunder(1.0, 8), 11.1, 0.95, 0, rev=0.5); mix(SFX, boom(1.3, 1.6), 11.1, 0.8)
for i in range(12): mix(SFX, clink(700 + (i * 137) % 900), 11.18 + i * 0.045, 0.3, -0.6 + 1.2 * ((i * 0.37) % 1))
mix(SFX, boom(0.6, 0.9), 11.3, 0.55); mix(SFX, boom(0.6, 0.9), 11.55, 0.65)

# 4 · EUREKA
for ch in MUS: ch[int(12.55 * SR):int(14.06 * SR)] = 0
mix(SFX, chime(midi(93), 1, 1.4), 12.65, 0.85, 0, rev=0.5); mix(SFX, chime(midi(100), 1, 1.0), 12.74, 0.5, 0.2, rev=0.5)
mix(SFX, riser(1.3, 1.0, 21), 12.76, 0.6)
mix(SFX, boom(1.7, 2.8), 14.06, 0.95, 0, rev=0.5); mix(SFX, zap(0.8, 0.8, 2), 14.07, 0.5, 0.2)
for j, f in enumerate([880, 1318, 1760, 2093, 2637]): mix(SFX, chime(f, 0.8, 1.6), 14.14 + j * 0.06, 0.42, -0.5 + 0.25 * j, rev=0.6)
mix(SFX, boom(0.6, 0.9), 14.38, 0.55)

# 5 · CHAT groove
drums(14.06, 22.3, True, True, 0.85)
bassline(14.06, 22.3, 0.95)
arps(14.06, 22.3, 0.6, 12, 0.25)
pads(14.06, 22.3, 1.0)
mix(SFX, whoosh(0.5, True, 1.0, 40), 14.95, 0.6)
for t0, mine in ((15.55, True), (16.55, False), (17.9, False), (19.05, True), (20.1, False), (21.75, False)): msg(t0, mine)
for a, b in ((16.0, 16.55), (17.1, 17.9), (19.45, 20.1), (21.3, 21.75)):
    for i in range(int((b - a) / 0.13)): mix(SFX, tick(), a + i * 0.13, 0.2)
for t0 in (16.78, 17.9, 20.1): mix(SFX, whoosh(0.3, True, 1, int(t0)), t0 - 0.18, 0.45); mix(SFX, boom(0.5, 0.8), t0, 0.55)
mix(SFX, chime(midi(88), 1, 1.2), 21.0, 0.65, 0, rev=0.4); mix(SFX, chime(midi(95), 1, 1.2), 21.12, 0.55, 0.2, rev=0.4)

# 6 · signal back, then the question
for ch in MUS: ch[int(22.35 * SR):int(22.6 * SR)] = 0
for j, m in enumerate((76, 81, 85, 88)): mix(SFX, chime(midi(m), 1, 1.4), 22.42 + j * 0.1, 0.6, -0.4 + 0.27 * j, rev=0.5)
mix(MUS, pad([midi(57), midi(61), midi(64), midi(68)], 3.9, 1.2), 22.8, 0.9, 0, rev=0.6)
for i, m in enumerate((69, 73, 76, 80, 81, 80, 76, 73)):
    mix(MUS, pluck(midi(m), 0.5, 1.2), 22.95 + i * 0.45, 0.45, -0.3 + 0.08 * i, rev=0.5)
for i in range(8): mix(SFX, pop(0.7), 24.85 + i * 0.12, 0.4, -0.7 + 0.2 * i)
mix(SFX, chime(midi(96), 1, 1.2), 25.9, 0.6, 0.1, rev=0.5)
for ch in MUS: ch[int(26.65 * SR):int(31.8 * SR)] = 0
mix(SFX, boom(1.4, 2.2), 26.7, 0.95, 0, rev=0.3); mix(SFX, buzz(0.25), 26.72, 0.6)
digi(27.0, 14, 0.045, 0.8, 7)
for at in (27.6, 28.2, 28.85, 29.45, 30.1, 31.0): digi(at, 3, 0.04, 0.45, int(at * 10))
mix(SFX, cricket(), 29.5, 0.6, 0.5)
mix(SFX, pop(1), 28.5, 0.8); mix(SFX, chime(midi(91), 1, 0.9), 28.55, 0.35, 0.2, rev=0.4)
mix(SFX, whoosh(0.35, False, 1.0, 51), 30.3, 0.6, -0.5)
mix(MUS, organ([45, 48, 52], 0.35), 30.5, 1.1, 0, rev=0.5); mix(MUS, organ([44, 47, 51], 0.9), 30.9, 1.1, 0, rev=0.6)

# 7 · closing card
mix(SFX, whoosh(0.5, True, 1.0, 61), 31.4, 0.8)
mix(SFX, boom(1.4, 2.4), 31.9, 0.9, 0, rev=0.5)
for j, f in enumerate([1318, 1760, 2637]): mix(SFX, chime(f, 0.8, 1.8), 31.95 + j * 0.07, 0.4, -0.3 + 0.3 * j, rev=0.6)
drums(31.9, 37.9, True, True, 0.9)
bassline(31.9, 37.9, 0.95)
arps(31.9, 37.9, 0.6, 12, 0.25)
pads(31.9, 37.9, 1.0)
for t0 in (32.85, 33.1, 33.45, 33.8): mix(SFX, whoosh(0.3, True, 1, int(t0 * 10)), t0 - 0.15, 0.4); mix(SFX, pop(1), t0 + 0.08, 0.5)
mix(SFX, pop(1), 34.35, 0.9); mix(SFX, chime(midi(93), 1, 1.0), 34.4, 0.45, 0.2, rev=0.4)
mix(SFX, boom(0.9, 1.0), 37.9, 0.8, 0, rev=0.6)
mix(MUS, pad([midi(57), midi(60), midi(64), midi(69)], 0.7, 1.7), 37.85, 1.0, 0, rev=0.8)
mix(SFX, chime(midi(93), 1, 2.0), 37.9, 0.6, 0, rev=0.8)

# ---------------- dialogue ----------------
def load(name):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'audio/{name}.mp3', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], capture_output=True, check=True)
    x = np.frombuffer(p.stdout, np.float32).copy(); x -= np.mean(x)
    x *= 0.13 / (np.sqrt(np.mean(x ** 2)) + 1e-6)
    n = min(int(0.012 * SR), len(x) // 4); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return x

for name, at, gain in (('e1', 0.10, 1.0), ('u1', 3.75, 1.08), ('e2', 8.90, 1.05), ('u2', 12.70, 1.08),
                       ('n1', 15.30, 1.0), ('e3', 22.90, 1.05), ('u3', 27.00, 1.08), ('n2', 32.20, 1.0)):
    x = load(name)
    if name == 'e1':  # her line breaks up as the call drops
        k = int((2.75 - at) * SR)
        for i, s in enumerate(range(k, len(x), int(0.05 * SR))):
            if i % 2: x[s:s + int(0.05 * SR)] = 0
    mix(VOX, x, at, gain, 0.0, rev=0.08)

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
