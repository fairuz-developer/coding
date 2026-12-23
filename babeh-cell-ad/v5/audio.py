"""Soundtrack for 'Sidang Kuota': synthesized music + SFX, with the recorded dialogue on top."""
import json, os, subprocess, wave
import numpy as np
from synth import *

TM = json.load(open('site/timing.json'))
VOICE = json.load(open('site/voice.json'))
VO, SC = TM['vo'], TM['scene']
word = lambda name, i: VO[name] + VOICE[name]['words'][i][1]

def down(d=0.6, vol=1.0):
    t = tt(d); f = 900 * (0.12 ** (t / d)); return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.minimum(1, (d - t) * 9) * vol * 0.13
def brass(notes, d, vol=1.0):
    t = tt(d); s = sum(sum(np.sin(2 * np.pi * midi(n) * k * t) / k for k in range(1, 9)) for n in notes)
    return s * np.minimum(1, t * 30) * np.minimum(1, (d - t) * 6) * vol * 0.045
def violin(m, d, vol=1.0):
    t = tt(d); f = midi(m) * (1 + 0.012 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t * 3))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return sum(np.sin(ph * k) / k for k in range(1, 7)) * np.minimum(1, t * 6) * np.minimum(1, (d - t) * 7) * vol * 0.09
def bell(m, vol=1.0, d=1.6):
    t = tt(d); f = midi(m)
    return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * (1.6 + r)) for r, a in ((1, 1), (2.76, .5), (5.4, .25))) * vol * 0.16
def heart(vol=1.0):
    t = tt(0.16); return np.sin(2 * np.pi * (52 + 40 * np.exp(-t * 40)) * t) * np.exp(-t * 26) * vol * 0.9
def scratch(vol=1.0):
    d = 0.42; t = tt(d); r = np.random.RandomState(5)
    f = 700 + 620 * np.sin(2 * np.pi * 6.5 * t) - 900 * t
    tone = np.sign(np.sin(2 * np.pi * np.cumsum(np.maximum(f, 60)) / SR))
    return (tone * 0.12 + band_noise(d, 3000, 700, 0.9, 5) * 1.3 * np.abs(np.sin(2 * np.pi * 6.5 * t))) * np.minimum(1, (d - t) * 12) * vol
def cricket(vol=1.0):
    d = 0.22; t = tt(d); return np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 38 * t) > 0.2) * np.sin(np.pi * t / d) * vol * 0.07
def wood(vol=1.0):
    t = tt(0.25); return (np.sin(2 * np.pi * 320 * t) * np.exp(-t * 30) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 22) + hp_noise(0.25, 1500, 9) * np.exp(-t * 90) * 1.6) * vol * 0.8
def msg(t0, mine):
    mix(SFX, ping(1568 if mine else 1047, 1, 0.3), t0, 0.5, 0.3 if mine else -0.3, rev=0.15)
    mix(SFX, ping(2093 if mine else 1568, 1, 0.35), t0 + 0.07, 0.42, 0.3 if mine else -0.3, rev=0.15)
def cut(at, seed): mix(SFX, whoosh(0.34, True, 1.0, seed), at - 0.19, 0.75)
def silence(a, b):
    for ch in MUS: ch[int(a * SR):int(b * SR)] *= 0

# interrogation groove: ticking clock, low plucks and a walking bass
def sleuth(a, b, vol=1.0):
    k = 0
    pat = [45, 45, 48, 45, 51, 50, 48, 44]
    while a + k * BEAT / 2 < b:
        ts = a + k * BEAT / 2
        mix(MUS, pluck(midi(pat[k % 8]), 0.3, 1.3), ts, 0.62 * vol, -0.15, rev=0.2)
        if k % 2 == 0: mix(MUS, bass(midi(33 if (k // 8) % 2 == 0 else 32), BEAT * 0.7), ts, 0.55 * vol)
        mix(MUS, hat(False), ts, 0.14 * vol, 0.35)
        if k % 4 == 2: mix(MUS, wood(0.35), ts, 0.5 * vol, 0.2, rev=0.3)
        k += 1

# 1 · hook: the table slam
mix(SFX, boom(1.5, 2.2), 0.0, 0.95, 0, rev=0.4); mix(SFX, wood(1.6), 0.0, 1.0, 0, rev=0.25)
for k, (x, at) in enumerate(((2500, 0.06), (2950, 0.11), (2250, 0.19))): mix(SFX, clink(x), at, 0.6, -0.5 + 0.5 * k, rev=0.2)
mix(MUS, brass([45, 48, 51], 0.9), 0.0, 1.1, 0, rev=0.5)
sleuth(0.9, SC['zadi'] - 0.05)
mix(SFX, boom(0.6, 0.9), word('d1', 3), 0.6); mix(SFX, boom(0.9, 1.1), word('d1', 5), 0.75)

# 2 · suspect one
cut(SC['deni'], 9); mix(SFX, wood(1.2), SC['deni'] + 0.1, 0.8, 0, rev=0.3); mix(SFX, pop(1), SC['deni'] + 0.3, 0.7)

# 3 · evidence one
cut(SC['ev1'], 12); mix(SFX, pop(1), SC['ev1'] + 0.08, 0.6)
for i in range(12): mix(SFX, tick(), SC['ev1'] + 0.2 + i * 0.055, 0.35, -0.5 + i * 0.09)
mix(SFX, boom(0.8, 1.0), word('d2', 3), 0.8, 0, rev=0.3); mix(MUS, brass([50, 53, 56], 0.55), word('d2', 3), 1.0, 0, rev=0.4)

# 4 · suspect two: a sleepy slide, then wide awake
cut(SC['maul'], 14); mix(SFX, wood(1.2), SC['maul'] + 0.1, 0.8, 0, rev=0.3); mix(SFX, pop(1), SC['maul'] + 0.3, 0.7)
for i in range(3): mix(SFX, whoosh(0.55, False, 0.5, 30 + i), SC['maul'] + 0.5 + i * 0.66, 0.3, 0.3)
mix(SFX, boom(0.8, 1.0), word('maul', 5), 0.7); mix(SFX, zap(0.3, 0.3, 4), word('maul', 5), 0.4)

# 5 · evidence two: the download bar
cut(SC['ev2'], 17); mix(SFX, pop(1), SC['ev2'] + 0.08, 0.6)
for i in range(16): mix(SFX, chime(midi(74 + i), 0.5, 0.12), SC['ev2'] + 0.2 + i * 0.075, 0.3, 0.2)
mix(SFX, boom(0.8, 1.0), word('d3', 4), 0.8, 0, rev=0.3); mix(MUS, brass([50, 53, 56], 0.55), word('d3', 4), 1.0, 0, rev=0.4)

# 6 · everything stops. crickets. then the call log.
silence(SC['zadi'], SC['solve'])
mix(SFX, scratch(1.0), SC['zadi'] - 0.04, 0.95, 0, rev=0.2)
for i in range(3): mix(SFX, cricket(), SC['zadi'] + 0.45 + i * 0.3, 0.9, 0.5, rev=0.3)
mix(MUS, pad([midi(45), midi(46)], SC['shy'] - VO['zadi'], 0.8), VO['zadi'], 0.8, 0, rev=0.5)
reveal = word('zadi', 2)
mix(SFX, riser(0.9, 1.0, 3), reveal - 0.9, 0.3)
mix(SFX, ping(1175, 1, 0.3), reveal, 0.8, 0, rev=0.2); mix(SFX, ping(1568, 1, 0.45), reveal + 0.12, 0.8, 0, rev=0.2); mix(SFX, boom(0.9, 1.2), reveal, 0.6, 0, rev=0.3)
mix(SFX, boom(0.7, 0.9), word('zadi', 5), 0.65)

# 7 · the culprit: sentimental, then the gavel
cut(SC['shy'], 21)
for i, m in enumerate((69, 72, 76, 77, 76)): mix(MUS, violin(m, 0.55, 0.9), SC['shy'] + 0.1 + i * 0.46, 1.0, 0, rev=0.6)
for ts in (19.0, 19.75, 20.45): mix(MUS, heart(), ts, 0.9); mix(MUS, heart(0.6), ts + 0.17, 0.9)
T = TM['stamp']
for k, at in enumerate((T, T + 0.5)):
    mix(SFX, wood(2.0), at, 1.0, 0, rev=0.4); mix(SFX, boom(1.1 + 0.3 * k, 1.5), at, 0.8, 0, rev=0.4)
mix(MUS, brass([44, 47, 50], 0.7), T + 0.5, 1.2, 0, rev=0.5)

# 8 · kuota gone → Babeh Cell
silence(SC['solve'], SC['logo'])
mix(SFX, down(0.6), SC['solve'], 0.8); mix(SFX, zap(0.5, 0.5, 6), SC['solve'], 0.4)
mix(MUS, pad([midi(45), midi(52), midi(57)], 1.5, 1.0), SC['solve'], 0.9, 0, rev=0.6)
for k in range(2): mix(SFX, ping(440, 1, 0.3), SC['solve'] + 0.45 + k * 0.3, 0.5)
mix(SFX, riser(0.9, 1.0, 21), 24.3 - 0.9, 0.65)
mix(SFX, whoosh(0.4, True, 1.0, 26), SC['logo'] - 0.15, 0.7); mix(SFX, pop(1), SC['logo'] + 0.1, 0.6)
mix(SFX, boom(1.7, 2.8), 24.3, 0.95, 0, rev=0.5); mix(SFX, zap(0.8, 0.8, 2), 24.31, 0.45, 0.2)
for j, f in enumerate([880, 1318, 1760, 2093, 2637]): mix(SFX, chime(f, 0.8, 1.6), 24.38 + j * 0.06, 0.42, -0.5 + 0.25 * j, rev=0.6)
drums(24.3, SC['unduh'], True, True, 0.85)
bassline(24.3, SC['unduh'], 0.95)
arps(24.3, SC['unduh'], 0.6, 12, 0.25)
pads(24.3, SC['unduh'], 1.0)
mix(SFX, whoosh(0.5, True, 1.0, 40), SC['chat'] - 0.2, 0.6)
for at, mine in zip(TM['chat'], (True, False, False, True, False, True, False)): msg(at, mine)
for at, lead in ((TM['chat'][1], 0.3), (TM['chat'][2], 0.45), (TM['chat'][4], 0.3), (TM['chat'][6], 0.28)):
    for i in range(int(lead / 0.11)): mix(SFX, tick(), at - lead + i * 0.11, 0.2)
for at in (word('n1', 7), word('n1', 9), word('n1', 11)): mix(SFX, whoosh(0.3, True, 1, int(at)), at - 0.18, 0.45); mix(SFX, boom(0.5, 0.8), at, 0.5)

# 9 · back online
mix(SFX, whoosh(0.4, True, 1.0, 44), SC['nyala'] - 0.2, 0.75)
for i, m in enumerate((76, 80, 83, 88)): mix(SFX, chime(midi(m), 1, 1.0), SC['nyala'] + 0.02 + i * 0.09, 0.6, -0.3 + 0.2 * i, rev=0.4)
mix(SFX, boom(1.0, 1.5), SC['nyala'], 0.7)
r = np.random.RandomState(12)
for i in range(40): mix(SFX, tick(float(r.uniform(0.3, 0.8))), SC['nyala'] + 0.08 + float(r.uniform(0, 1.3)), 0.4, float(r.uniform(-0.8, 0.8)), rev=0.2)

# 10 · Zadi is downloading
silence(SC['unduh'], SC['cta'])
mix(SFX, scratch(0.7), SC['unduh'] - 0.05, 0.7)
mix(SFX, ping(1568, 1, 0.3), SC['unduh'] + 0.14, 0.9, 0, rev=0.2); mix(SFX, ping(2093, 1, 0.5), SC['unduh'] + 0.26, 0.9, 0, rev=0.2)
for k in range(int((VO['zz'] - SC['unduh'] - 0.2) / (BEAT / 2))):
    mix(MUS, pluck(midi([57, 58, 60, 61, 63, 64][min(k, 5)]), 0.25, 1.4), SC['unduh'] + 0.25 + k * BEAT / 2, 0.7, rev=0.2)
mix(SFX, boom(1.3, 1.8), VO['zz'], 0.85, 0, rev=0.4); mix(SFX, wood(1.5), VO['zz'] + 0.22, 0.8, 0, rev=0.3)

# 11 · closing card
A = SC['cta']
cut(A, 61)
mix(SFX, boom(1.4, 2.4), A + 0.1, 0.9, 0, rev=0.5)
for j, f in enumerate([1318, 1760, 2637]): mix(SFX, chime(f, 0.8, 1.8), A + 0.15 + j * 0.07, 0.4, -0.3 + 0.3 * j, rev=0.6)
drums(A + 0.1, 38.6, True, True, 0.9)
bassline(A + 0.1, 38.6, 0.95)
arps(A + 0.1, 38.6, 0.6, 12, 0.25)
pads(A + 0.1, 38.6, 1.0)
for at in (0.9, 1.1, 1.35, 1.6): mix(SFX, whoosh(0.3, True, 1, int(at * 10)), A + at - 0.15, 0.4); mix(SFX, pop(1), A + at + 0.08, 0.5)
mix(SFX, pop(1), A + 2.0, 0.9); mix(SFX, chime(midi(93), 1, 1.0), A + 2.05, 0.45, 0.2, rev=0.4)
mix(SFX, boom(0.9, 1.0), 38.6, 0.8, 0, rev=0.6)
mix(MUS, pad([midi(57), midi(60), midi(64), midi(69)], 0.6, 1.7), 38.55, 1.0, 0, rev=0.8)
mix(SFX, chime(midi(93), 1, 2.0), 38.6, 0.6, 0, rev=0.8)

# ---------------- dialogue ----------------
def load(name):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'audio/{name}.mp3', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], capture_output=True, check=True)
    x = np.frombuffer(p.stdout, np.float32).copy(); x -= np.mean(x)
    x *= 0.13 / (np.sqrt(np.mean(x ** 2)) + 1e-6)
    n = min(int(0.012 * SR), len(x) // 4); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return x

GAIN = dict(d1=1.2, deni=1.1, d2=1.1, maul=1.1, d3=1.1, zadi=1.15, d4=1.15, n1=1.0, yes=1.05, zz=1.15, n2=1.0)
PAN = dict(d1=0.0, deni=0.0, d2=0.15, maul=0.0, d3=0.15, zadi=0.0, d4=0.0, n1=0.0, yes=0.0, zz=-0.15, n2=0.0)
for name, gain in GAIN.items():
    if not os.path.exists(f'audio/{name}.mp3'):
        print('missing voice line:', name); continue
    mix(VOX, load(name), VO[name], gain, PAN[name], rev=0.06)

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
