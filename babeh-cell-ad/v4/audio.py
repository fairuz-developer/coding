"""Soundtrack for 'Calon Mertua Nelpon': synthesized music + SFX, with the recorded dialogue on top."""
import subprocess, wave
import numpy as np
from synth import *

def tut(vol=1.0, d=0.22):  # the busy tone of a dropped call
    t = tt(d); return np.sin(2 * np.pi * 425 * t) * np.minimum(1, t * 200) * np.minimum(1, (d - t) * 200) * vol * 0.3
def ring(vol=1.0, d=0.34):
    t = tt(d); return (np.sin(2 * np.pi * 880 * t) + np.sin(2 * np.pi * 1108 * t)) * (np.sin(2 * np.pi * 22 * t) > 0) * np.minimum(1, (d - t) * 60) * vol * 0.12
def digi(t0, n=14, step=0.045, vol=1.0, seed=1):
    r = np.random.RandomState(seed)
    for i in range(n):
        f = float(r.uniform(180, 3200)); t = tt(step * 0.8)
        mix(SFX, np.sign(np.sin(2 * np.pi * f * t)) * 0.14 * vol, t0 + i * step, 1.0, float(r.uniform(-0.6, 0.6)))
def down(d=0.6, vol=1.0):
    t = tt(d); f = 900 * (0.12 ** (t / d)); return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.minimum(1, (d - t) * 9) * vol * 0.13
def thunder(vol=1.0, seed=2):
    d = 1.2; t = tt(d)
    return (band_noise(d, 2600, 90, 1.3, seed) * np.exp(-t * 2.8) * 3.0 + hp_noise(d, 2000, seed) * np.exp(-t * 18) * 1.5) * vol
def organ(notes, d, vol=1.0):
    t = tt(d); s = sum(np.sin(2 * np.pi * midi(n) * k * t) / k for n in notes for k in (1, 2, 4))
    return s * np.minimum(1, t * 20) * np.minimum(1, (d - t) * 8) * vol * 0.05
def violin(m, d, vol=1.0):
    t = tt(d); f = midi(m) * (1 + 0.012 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t * 3))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return sum(np.sin(ph * k) / k for k in range(1, 7)) * np.minimum(1, t * 6) * np.minimum(1, (d - t) * 7) * vol * 0.09
def bell(m, vol=1.0, d=1.6):
    t = tt(d); f = midi(m)
    return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * (1.6 + r)) for r, a in ((1, 1), (2.76, .5), (5.4, .25))) * vol * 0.16
def heart(vol=1.0):
    t = tt(0.16); return np.sin(2 * np.pi * (52 + 40 * np.exp(-t * 40)) * t) * np.exp(-t * 26) * vol * 0.9
def msg(t0, mine):
    mix(SFX, ping(1568 if mine else 1047, 1, 0.3), t0, 0.5, 0.3 if mine else -0.3, rev=0.15)
    mix(SFX, ping(2093 if mine else 1568, 1, 0.35), t0 + 0.07, 0.42, 0.3 if mine else -0.3, rev=0.15)

# 1 · HOOK
mix(SFX, boom(1.6, 2.4), 0.0, 0.9, 0, rev=0.4); mix(SFX, thunder(1.0, 4), 0.0, 0.5, rev=0.4)
mix(MUS, organ([38, 41, 44], 2.05), 0.0, 1.5, 0, rev=0.6)
mix(SFX, boom(0.6, 0.9), 1.38, 0.7)

# 2 · nervous: heartbeat and tiptoe plucks
mix(SFX, whoosh(0.3, True, 1.0, 9), 1.95, 0.7)
for ts in (2.15, 2.9, 3.65, 4.3, 4.85, 5.2):
    mix(MUS, heart(), ts, 0.9); mix(MUS, heart(0.6), ts + 0.17, 0.9)
for i in range(11):
    mix(MUS, pluck(midi([62, 65, 68, 65][i % 4]), 0.2, 1.1), 2.2 + i * 0.29, 0.45, -0.4 if i % 2 else 0.4, rev=0.3)
mix(SFX, riser(0.65, 1.0, 5), 4.75, 0.45)

# 3 · the line goes dead
for ch in MUS: ch[int(5.45 * SR):int(5.9 * SR)] = 0
digi(5.45, 12, 0.04, 1.0, 3); mix(SFX, down(0.5), 5.47, 0.9)
for k in range(3): mix(SFX, tut(), 5.5 + k * 0.32, 0.95)
mix(SFX, boom(1.1, 1.6), 5.6, 0.85, 0, rev=0.4)
mix(SFX, pop(1), 6.0, 0.7)
mix(MUS, pad([midi(50), midi(53), midi(56)], 2.6, 1.0), 6.2, 0.7, 0, rev=0.6)

# 4 · the text message
mix(SFX, ping(1175, 1, 0.3), 8.92, 0.8, 0, rev=0.2); mix(SFX, ping(1568, 1, 0.45), 9.04, 0.8, 0, rev=0.2)
mix(MUS, organ([40, 43, 46], 3.6), 9.0, 0.9, 0, rev=0.7)
for at in (9.75, 11.9): mix(SFX, boom(0.6, 0.8), at, 0.55)

# 5 · wedding bells for the wrong man
mix(SFX, whoosh(0.4, True, 1.0, 12), 12.5, 0.7)
for i, m in enumerate((84, 79, 84, 88, 84, 79)): mix(MUS, bell(m), 12.68 + i * 0.28, 0.75, -0.3 if i % 2 else 0.3, rev=0.5)
for m, at, d in ((76, 13.3, 0.7), (75, 14.0, 0.7), (72, 14.7, 1.25)): mix(MUS, violin(m, d), at, 1.0, 0, rev=0.5)
mix(SFX, boom(0.7, 1.0), 14.3, 0.7); mix(SFX, boom(0.7, 1.0), 14.6, 0.75)

# 6 · eureka, logo, chat
for ch in MUS: ch[int(15.9 * SR):int(17.1 * SR)] = 0
mix(SFX, chime(midi(93), 1, 1.4), 16.02, 0.85, 0, rev=0.5); mix(SFX, chime(midi(100), 1, 1.0), 16.11, 0.5, 0.2, rev=0.5)
mix(SFX, riser(1.0, 1.0, 21), 16.1, 0.6)
mix(SFX, boom(1.7, 2.8), 17.1, 0.95, 0, rev=0.5); mix(SFX, zap(0.8, 0.8, 2), 17.11, 0.5, 0.2)
for j, f in enumerate([880, 1318, 1760, 2093, 2637]): mix(SFX, chime(f, 0.8, 1.6), 17.18 + j * 0.06, 0.42, -0.5 + 0.25 * j, rev=0.6)
drums(17.1, 22.2, True, True, 0.85)
bassline(17.1, 22.2, 0.95)
arps(17.1, 22.2, 0.6, 12, 0.25)
pads(17.1, 22.2, 1.0)
mix(SFX, whoosh(0.5, True, 1.0, 40), 17.75, 0.6)
for t0, mine in ((17.95, True), (18.6, False), (19.55, False), (20.3, True), (20.85, False), (21.8, False)): msg(t0, mine)
for a, b in ((18.2, 18.6), (19.05, 19.55), (20.45, 20.85), (21.5, 21.8)):
    for i in range(int((b - a) / 0.13)): mix(SFX, tick(), a + i * 0.13, 0.2)
for t0 in (18.05, 18.55, 20.75): mix(SFX, whoosh(0.3, True, 1, int(t0)), t0 - 0.18, 0.45); mix(SFX, boom(0.5, 0.8), t0, 0.5)
mix(SFX, chime(midi(88), 1, 1.2), 21.35, 0.65, 0, rev=0.4); mix(SFX, chime(midi(95), 1, 1.2), 21.47, 0.55, 0.2, rev=0.4)

# 7 · calling back: heroic build
mix(SFX, whoosh(0.4, True, 1.0, 55), 22.15, 0.8); mix(SFX, boom(1.0, 1.4), 22.3, 0.8)
drums(22.3, 25.1, True, True, 0.9)
bassline(22.3, 25.1, 1.0)
pads(22.3, 25.1, 1.0)
mix(SFX, boom(0.6, 0.9), 23.31, 0.6); mix(SFX, boom(0.8, 1.1), 24.19, 0.7)

# 8 · he calls back, and melts
for ch in MUS: ch[int(25.15 * SR):int(25.65 * SR)] = 0
mix(SFX, ring(), 25.22, 0.9); mix(SFX, ring(), 25.45, 0.9)
mix(MUS, pad([midi(57), midi(61), midi(64), midi(68)], 4.5, 1.2), 25.65, 1.0, 0, rev=0.7)
for i, m in enumerate((69, 73, 76, 81, 80, 76, 73, 76, 81)):
    mix(MUS, pluck(midi(m), 0.5, 1.2), 25.75 + i * 0.47, 0.45, -0.3 + 0.075 * i, rev=0.5)
for m, at, d in ((81, 27.6, 1.2), (83, 28.8, 0.6), (85, 29.36, 0.85)): mix(MUS, violin(m, d), at, 0.7, 0, rev=0.6)

# 9 · his credit dies
for ch in MUS: ch[int(30.18 * SR):int(33.3 * SR)] = 0
digi(30.2, 12, 0.04, 1.0, 9); mix(SFX, down(0.45), 30.2, 0.9)
for k in range(2): mix(SFX, tut(), 30.22 + k * 0.28, 0.9)
mix(SFX, boom(1.2, 1.9), 30.25, 0.9, 0, rev=0.4)
mix(SFX, thunder(1.0, 8), 30.72, 0.7, 0, rev=0.4)
mix(MUS, organ([45, 48, 51], 2.6), 30.75, 1.1, 0, rev=0.6)
mix(SFX, boom(0.9, 1.2), 31.66, 0.75); mix(SFX, pop(1), 32.1, 0.8)

# 10 · closing card
A = 33.4
mix(SFX, whoosh(0.5, True, 1.0, 61), A - 0.4, 0.8)
mix(SFX, boom(1.4, 2.4), A + 0.1, 0.9, 0, rev=0.5)
for j, f in enumerate([1318, 1760, 2637]): mix(SFX, chime(f, 0.8, 1.8), A + 0.15 + j * 0.07, 0.4, -0.3 + 0.3 * j, rev=0.6)
drums(A + 0.1, 38.4, True, True, 0.9)
bassline(A + 0.1, 38.4, 0.95)
arps(A + 0.1, 38.4, 0.6, 12, 0.25)
pads(A + 0.1, 38.4, 1.0)
for at in (1.05, 1.3, 1.65, 2.0): mix(SFX, whoosh(0.3, True, 1, int(at * 10)), A + at - 0.15, 0.4); mix(SFX, pop(1), A + at + 0.08, 0.5)
mix(SFX, pop(1), A + 2.55, 0.9); mix(SFX, chime(midi(93), 1, 1.0), A + 2.6, 0.45, 0.2, rev=0.4)
mix(SFX, boom(0.9, 1.0), 38.4, 0.8, 0, rev=0.6)
mix(MUS, pad([midi(57), midi(60), midi(64), midi(69)], 0.7, 1.7), 38.35, 1.0, 0, rev=0.8)
mix(SFX, chime(midi(93), 1, 2.0), 38.4, 0.6, 0, rev=0.8)

# ---------------- dialogue ----------------
def load(name, phone=False):
    af = ['-af', 'highpass=f=300,lowpass=f=3400'] if phone else []
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'audio/{name}.mp3', *af, '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], capture_output=True, check=True)
    x = np.frombuffer(p.stdout, np.float32).copy(); x -= np.mean(x)
    x *= 0.13 / (np.sqrt(np.mean(x ** 2)) + 1e-6)
    n = min(int(0.012 * SR), len(x) // 4); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return x

# name, start, gain, through the phone line?
for name, at, gain, phone in (('b1', 0.05, 1.2, False), ('u1', 2.15, 1.1, False), ('op', 5.75, 1.05, True),
                              ('b2', 8.95, 1.1, False), ('n1', 16.0, 1.0, False), ('u2', 22.35, 1.1, False),
                              ('b3', 25.6, 1.1, False), ('u3', 30.7, 1.15, False), ('n2', 33.6, 1.0, False)):
    x = load(name, phone)
    if name == 'u1':  # the call drops right after "enggak"
        x = x[: int((5.45 - at) * SR)].copy(); n = int(0.02 * SR); x[-n:] *= np.linspace(1, 0, n)
    mix(VOX, x, at, gain, 0.0, rev=0.06)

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
st = np.stack([MUS[c] * (1 - 0.55 * env) * 0.55 + SFX[c] * (1 - 0.4 * env) * 0.72 + VOX[c] * 1.65 + RV[c] * 0.45 for c in range(2)], 1)
fo = int(0.3 * SR); st[-fo:] *= np.linspace(1, 0, fo)[:, None]
st = np.tanh(st * 1.15) / np.tanh(1.15)
st *= 0.89 / np.max(np.abs(st))
with wave.open('audio/mix.wav', 'wb') as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR); wf.writeframes((st * 32767).astype(np.int16).tobytes())
print('ok', len(st) / SR, 's  rms', float(np.sqrt(np.mean(st ** 2))))
