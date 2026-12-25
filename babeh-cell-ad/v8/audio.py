"""Soundtrack for 'Ujian 10 Menit Lagi': synthesized music + SFX, with the recorded dialogue on top."""
import json, re, subprocess, wave
import numpy as np
from synth import *

TM = json.load(open('site/timing.json'))
VOICE = json.load(open('site/voice.json'))
VO, SC = TM['vo'], TM['scene']
dur = lambda name: VOICE[name]['dur']

def word(name, pattern, frac):
    """Same rule as wordAt() in main.js."""
    w = next((x for x in VOICE[name]['words'] if re.search(pattern, x[0], re.I)), None)
    return VO[name] + (w[1] if w else dur(name) * frac)

# ---------------- instruments ----------------
def piano(m, d=2.0, vol=1.0):
    t = tt(d); f = midi(m)
    s = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * (1.5 + 1.1 * i)) for i, (r, a) in enumerate(((1, 1), (2.002, .45), (3.005, .2), (4.012, .1), (5.02, .05))))
    s *= np.minimum(1, t * 300) * np.minimum(1, (d - t) * 12)
    s[:220] += np.random.RandomState(m).randn(220) * np.linspace(0.12, 0, 220)
    return s * vol * 0.2
def voice_lead(m, d, vol=1.0):
    """A wordless sung line: sine with vibrato and a little breath."""
    t = tt(d); vib = 0.014 * np.sin(2 * np.pi * 5.4 * t) * np.clip((t - 0.18) * 3, 0, 1)
    ph = 2 * np.pi * np.cumsum(midi(m) * (1 + vib)) / SR
    s = np.sin(ph) + 0.28 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
    return s * np.minimum(1, t * 9) * np.minimum(1, (d - t) * 7) * vol * 0.11
def square(m, d, vol=1.0):
    t = tt(d); return np.sign(np.sin(2 * np.pi * midi(m) * t)) * np.minimum(1, t * 400) * np.minimum(1, (d - t) * 60) * vol * 0.08
def airhorn(d, vol=1.0):
    t = tt(d); s = sum(2 * ((f * t) % 1) - 1 for f in (466, 470, 587, 698, 932))
    return s * np.minimum(1, t * 80) * np.minimum(1, (d - t) * 25) * vol * 0.06
def brass(notes, d, vol=1.0):
    t = tt(d); s = sum(sum(np.sin(2 * np.pi * midi(n) * k * t) / k for k in range(1, 9)) for n in notes)
    return s * np.minimum(1, t * 30) * np.minimum(1, (d - t) * 6) * vol * 0.045
def down(d=0.6, vol=1.0):
    t = tt(d); f = 900 * (0.12 ** (t / d)); return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.minimum(1, (d - t) * 9) * vol * 0.13
def slide(d, f0, f1, vol=1.0):
    t = tt(d); f = f0 * (f1 / f0) ** (t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t * 40) * np.minimum(1, (d - t) * 12) * vol * 0.22
def scratch(vol=1.0):
    d = 0.42; t = tt(d); f = 700 + 620 * np.sin(2 * np.pi * 6.5 * t) - 900 * t
    tone = np.sign(np.sin(2 * np.pi * np.cumsum(np.maximum(f, 60)) / SR))
    return (tone * 0.12 + band_noise(d, 3000, 700, 0.9, 5) * 1.3 * np.abs(np.sin(2 * np.pi * 6.5 * t))) * np.minimum(1, (d - t) * 12) * vol
def wood(vol=1.0):
    t = tt(0.25); return (np.sin(2 * np.pi * 320 * t) * np.exp(-t * 30) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 22) + hp_noise(0.25, 1500, 9) * np.exp(-t * 90) * 1.6) * vol * 0.8
def heart(vol=1.0):
    t = tt(0.16); return np.sin(2 * np.pi * (52 + 40 * np.exp(-t * 40)) * t) * np.exp(-t * 26) * vol * 0.9
def cricket(vol=1.0):
    d = 0.22; t = tt(d); return np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 38 * t) > 0.2) * np.sin(np.pi * t / d) * vol * 0.07
def thunder(vol=1.0, d=2.2):
    t = tt(d); n = band_noise(d, 220, 70, 1.1, 17)
    return n * np.minimum(1, t * 14) * np.exp(-t * 1.8) * vol * 2.2
def rain(a, b, vol=1.0):
    d = b - a; t = tt(d); s = hp_noise(d, 1400, 23) * 0.05 + band_noise(d, 700, 700, 1.4, 24) * 0.06
    s *= np.minimum(1, t * 3) * np.minimum(1, (d - t) * 8)
    mix(SFX, s, a, vol)
    r = np.random.RandomState(31)
    for _ in range(int(d * 14)): mix(SFX, clink(float(r.uniform(2400, 5200)), float(r.uniform(0.03, 0.1))), a + float(r.uniform(0, d - 0.4)), vol, float(r.uniform(-0.8, 0.8)), rev=0.2)
def msg(t0, mine):
    mix(SFX, ping(1568 if mine else 1047, 1, 0.3), t0, 0.5, 0.3 if mine else -0.3, rev=0.15)
    mix(SFX, ping(2093 if mine else 1568, 1, 0.35), t0 + 0.07, 0.42, 0.3 if mine else -0.3, rev=0.15)
def cut(at, seed, vol=0.7): mix(SFX, whoosh(0.34, True, 1.0, seed), at - 0.19, vol)

# ---------------- ballad and sung line ----------------
SONG = 60 / 72  # one beat
CHORDS = [(45, 57, 60, 64), (41, 53, 57, 60), (48, 55, 60, 64), (43, 55, 59, 62)]  # Am F C G

def ballad(t0, t1, vol=1.0, strings=1.0):
    """Arpeggios and soft strings, two beats per chord."""
    k = 0
    while t0 + k * SONG * 2 < t1 - 0.05:
        at = t0 + k * SONG * 2; ch = CHORDS[k % 4]; length = min(SONG * 2, t1 - at)
        mix(MUS, piano(ch[0], 2.2, 1.1), at, vol, -0.1, rev=0.4)
        for i, n in enumerate((ch[1], ch[2], ch[3], ch[2])):
            ts = at + i * SONG / 2
            if ts < t1 - 0.05: mix(MUS, piano(n, min(1.6, t1 - ts + 0.3), 0.85), ts, vol, -0.3 + 0.2 * i, rev=0.45)
        mix(MUS, pad([midi(n) for n in ch[1:]], length + 0.3, strings), at, vol, 0, rev=0.6)
        k += 1

def line(t0, notes, vol=1.0, until=99):
    at = t0
    for m, beats in notes:
        d = beats * SONG
        if at >= until: break
        if m: mix(MUS, voice_lead(m, min(d + 0.08, until - at), vol), at, 1.0, 0.05, rev=0.7)
        at += d

def silence(a, b):
    """Cut the music (and most of its reverb) dead between two moments."""
    for ch in MUS: ch[int(a * SR):int(b * SR)] *= 0
    for ch in REV: ch[int(a * SR):int(min(b, a + 0.4) * SR)] *= 0.2
def wind(a, b, vol=1.0, seed=41):
    d = b - a; t = tt(d); s = band_noise(d, 420, 420, 0.9, seed) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.45 * t + 1))
    mix(SFX, s * np.minimum(1, t * 5) * np.minimum(1, (d - t) * 9) * 0.5, a, vol)
def snore(d=1.3, vol=1.0, seed=51):
    t = tt(d); breath = np.sin(np.pi * t / d) ** 2
    return band_noise(d, 180, 320, 0.7, seed) * breath * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 27 * t))) * vol * 1.3
def beep(f, d, vol=1.0):
    t = tt(d); return np.sin(2 * np.pi * f * t) * np.minimum(1, t * 300) * np.minimum(1, (d - t) * 60) * vol * 0.22
def lullaby(a, b, vol=1.0):
    tune = [84, 79, 81, 76, 77, 72, 74, 79]
    k = 0
    while a + k * 0.34 < b - 0.1:
        mix(MUS, chime(midi(tune[k % 8]), 0.55, min(1.0, b - a - k * 0.34)), a + k * 0.34, vol, -0.25 + 0.5 * (k % 2), rev=0.5); k += 1

def alarm(a, b, vol=1.0):
    """A wind-up alarm clock: a hammer rattling between two bells."""
    k = 0
    while a + k * 0.055 < b:
        if (k // 12) % 3 != 2: mix(SFX, clink(2350 if k % 2 else 2900, 0.9), a + k * 0.055, vol, 0.45, rev=0.1)
        k += 1
def ticks(a, b, step, vol=1.0):
    k = 0
    while a + k * step < b - 0.02:
        mix(SFX, wood(0.35) if k % 2 else tick(1.1), a + k * step, vol, -0.2 if k % 2 else 0.2); k += 1

# 1 · ten minutes to go: the alarm rings, nobody hears it
g1 = SC['gate']
mix(SFX, boom(1.6, 2.0), 0.0, 0.85, 0, rev=0.5)
alarm(0.02, g1, 0.55)
ticks(0.0, g1, 0.46875, 0.8)
mix(MUS, pad([midi(33), midi(45), midi(46)], g1, 1.4), 0.0, 1.0, 0, rev=0.5)
for at in (0.0, 0.94, 1.88): mix(SFX, heart(1.3), at, 0.9); mix(SFX, heart(0.8), at + 0.18, 0.9)
mix(SFX, snore(1.1, 1.0), 0.3, 0.8); mix(SFX, snore(0.9, 1.0, 53), 1.5, 0.8)

# 2 · at the gate
z1 = VO['z1']
cut(g1, 12, 0.6)
k = 0
while g1 + k * 0.117 < z1 - 0.3:
    mix(MUS, pluck(midi([57, 60, 64, 60, 58, 62, 65, 62][(k // 2) % 8]), 0.12, 1.1), g1 + k * 0.117, 0.6, -0.4 + 0.8 * (k % 2), rev=0.2); k += 1
ticks(g1, z1 - 0.3, 0.234, 0.5)
mix(SFX, boom(1.0, 1.0), VO['d1'], 0.45)
mix(SFX, scratch(0.9), z1 - 0.34, 0.7)
for i in range(3): mix(SFX, cricket(), z1 + 0.6 + i * 0.24, 0.8, 0.45, rev=0.3)

# 3 · one grey tick
c = SC['chat']
cut(c, 14, 0.7)
for i in range(3): msg(c + 0.1 + i * 0.3, True)
ticks(c, SC['call'], 0.375, 0.6)
mix(SFX, down(0.4, 0.8), c + 0.8, 0.6, 0, rev=0.3)

# 4 · the operator
q = SC['call']
mix(SFX, beep(425, 0.24, 1.5), q + 0.04, 0.9)
mix(MUS, pad([midi(36), midi(43), midi(48)], SC['rage'] - q, 0.9), q, 1.0, 0, rev=0.5)
ticks(q, SC['rage'], 0.5, 0.35)
empty = word('op', r'tidak', 0.66)
mix(SFX, boom(0.9, 1.2), empty, 0.55); mix(SFX, wood(1.2), empty, 0.5)
for i in range(3): mix(SFX, beep(480, 0.11, 1.0), SC['rage'] - 0.34 + i * 0.12, 0.6)

# 5 · now?!
r0 = SC['rage']
silence(r0 - 0.02, SC['deni'])
mix(SFX, scratch(1.1), r0 - 0.04, 0.9)
mbak = word('d2', r'mbak', 0.62)
mix(SFX, boom(1.4, 1.2), VO['d2'], 0.5, 0, rev=0.3)
mix(SFX, boom(1.6, 1.2), mbak, 0.6, 0, rev=0.3); mix(MUS, brass([56, 59, 62, 65], 0.55), mbak, 1.1, 0, rev=0.4)

# 6 · the graduation that will never be
d0 = SC['deni']
silence(d0, d0 + 0.02)
ballad(d0, SC['idea'], 1.05, 1.35)
line(d0 + SONG * 1.2, [(76, 1.5), (74, .5), (72, 1), (74, 1), (76, 2)], 0.6, until=SC['idea'])
mix(SFX, chime(midi(93), 0.9, 1.2), VO['deni'] + 0.15, 0.45, 0.3, rev=0.6)

# 7 · the idea
i0 = SC['idea']
silence(i0, SC['flow'])
for j, m in enumerate((79, 84, 88, 91, 96)): mix(SFX, chime(midi(m), 1, 1.0), i0 + j * 0.06, 0.45, -0.4 + 0.2 * j, rev=0.5)
mix(SFX, boom(1.2, 1.2), i0 + 0.2, 0.7, 0, rev=0.4)
mix(SFX, riser(0.6, 1.0, 29), SC['flow'] - 0.6, 0.35)

# 8 · how to pay: the groove
cut(SC['flow'], 25)
mix(SFX, boom(1.3, 2.0), SC['flow'], 0.8, 0, rev=0.4)
drums(SC['flow'], SC['ting'] - 0.1, True, True, 0.8)
bassline(SC['flow'], SC['ting'] - 0.1, 0.9)
arps(SC['flow'], SC['ting'] - 0.1, 0.55, 12, 0.25)
pads(SC['flow'], SC['ting'] - 0.1, 0.9)
for at, mine in zip(TM['chat'], (True, False, True, False, True, False, False)): msg(at, mine)
for at in (TM['chat'][1], TM['chat'][3], TM['chat'][5], TM['chat'][6]):
    for i in range(3): mix(SFX, tick(), at - 0.3 + i * 0.1, 0.2)
for at in (TM['chat'][0], TM['chat'][2], TM['chat'][4]): mix(SFX, chime(midi(91), 0.8, 0.8), at, 0.35, 0, rev=0.3)
for at in (word('n1', r'bca', 0.43), word('n1', r'cash', 0.68)): mix(SFX, wood(0.8), at, 0.5); mix(SFX, pop(1), at + 0.02, 0.5)

# 9 · TING
t9 = SC['ting']
silence(t9 - 0.08, SC['ring'])
mix(SFX, ping(2093, 1.6, 0.9), t9 + 0.02, 0.8, 0, rev=0.5); mix(SFX, ping(3136, 1.4, 0.9), t9 + 0.11, 0.6, 0.2, rev=0.5)
for j, m in enumerate((84, 88, 91, 96, 100)): mix(SFX, chime(midi(m), 1, 0.9), t9 + 0.16 + j * 0.07, 0.4, -0.5 + 0.25 * j, rev=0.5)
mix(MUS, pad([midi(60), midi(64), midi(67), midi(72)], SC['ring'] - t9, 1.4), t9, 1.0, 0, rev=0.6)

# 10 · call number thirty-seven
r1 = SC['ring']
silence(r1 - 0.02, SC['run'])
for at in (r1, r1 + 0.5, r1 + 1.0): mix(SFX, ring_tone(0.46, 2.0), at, 0.8, -0.4); mix(SFX, square(38, 0.4, 1.6), at, 0.7, -0.4)
alarm(r1, SC['wake'], 0.4)
mix(SFX, riser(SC['wake'] - r1, 1.0, 31), r1, 0.4)
mix(SFX, pop(1), r1 + 1.05, 1.0)

# 11 · eyes open
w0 = SC['wake']
mix(SFX, boom(1.7, 1.2), w0, 0.85, 0, rev=0.4); mix(MUS, brass([50, 53, 56, 62], 0.5), w0, 1.3, 0, rev=0.4)
mix(SFX, wood(1.5), w0, 0.6)
mix(SFX, riser(0.4, 1.0, 33), SC['run'] - 0.4, 0.4)

# 12 · the sprint
s0, s1 = SC['run'], SC['arrive']
cut(s0, 41, 0.8)
k = 0
while s0 + k * 0.1667 < s1 - 0.1:
    at = s0 + k * 0.1667
    if k % 2 == 0: mix(MUS, kick(), at, 0.85)
    else: mix(MUS, snare_clap(), at, 0.35, 0.05, rev=0.15)
    mix(MUS, hat(False), at + 0.083, 0.3, 0.2)
    mix(MUS, pluck(midi([69, 72, 76, 72, 74, 77, 81, 77][k % 8]), 0.16, 1.4), at, 0.7, -0.4 + 0.8 * (k % 2), rev=0.2)
    if k % 2 == 0: mix(MUS, bass(midi([33, 33, 36, 38][(k // 4) % 4]), 0.3), at, 1.0)
    k += 1
for k in range(int((s1 - s0) * 6.5)): mix(SFX, wood(0.5), s0 + k / 6.5, 0.45, -0.15 if k % 2 else 0.15)
for i, at in enumerate((s0 + 1.0, s0 + 2.3, s1 - 0.45)): mix(SFX, whoosh(0.45, True, 1.0, 70 + i), at, 0.55, -0.6 if i % 2 else 0.6)

# 13 · the exam is tomorrow
a0, stop = SC['arrive'], SC['arrive'] + 0.34
punch = word('z2', r'besok', 0.45)
silence(a0, SC['nap'])
mix(SFX, band_noise(0.4, 3400, 900, 0.5, 77) * np.exp(-tt(0.4) * 5) * 2.6, a0, 0.8)
mix(SFX, boom(1.0, 1.0), stop, 0.6)
for k in range(8):
    at = stop + 0.1 + k * 0.24
    if at < punch - 0.3: mix(SFX, band_noise(0.17, 900 if k % 2 else 1500, 700 if k % 2 else 1700, 0.8, 80 + k) * np.sin(np.pi * tt(0.17) / 0.17) * 1.6, at, 0.45)
mix(SFX, scratch(1.25), punch + 0.55, 0.95)
mix(SFX, boom(1.2, 1.4), punch, 0.6, 0, rev=0.3)
for i, (m, d) in enumerate(((58, 0.16), (57, 0.16), (55, 0.4))): mix(SFX, brass([m, m - 12], d + 0.04), punch + 0.7 + i * 0.18, 0.9, 0, rev=0.3)
for i in range(4): mix(SFX, cricket(), punch + 0.85 + i * 0.24, 0.8, -0.5 if i % 2 else 0.5, rev=0.3)

# 14 · good night
n0 = SC['nap']
lullaby(n0, SC['cta'] - 0.1, 0.9)
mix(SFX, snore(0.9, 0.9, 55), n0 + 0.1, 0.55)
mix(SFX, slide(0.45, 900, 160, 1.0), SC['cta'] - 0.6, 0.55, 0, rev=0.3)

# 15 · closing card
A, END = SC['cta'], TM['duration'] - 0.45
silence(A - 0.02, A)
cut(A, 61)
mix(SFX, boom(1.4, 2.4), A + 0.1, 0.9, 0, rev=0.5)
for j, f in enumerate([1318, 1760, 2637]): mix(SFX, chime(f, 0.8, 1.8), A + 0.15 + j * 0.07, 0.4, -0.3 + 0.3 * j, rev=0.6)
drums(A + 0.1, END, True, True, 0.9)
bassline(A + 0.1, END, 0.95)
arps(A + 0.1, END, 0.6, 12, 0.25)
pads(A + 0.1, END, 1.0)
for at in (0.9, 1.1, 1.35, 1.5): mix(SFX, whoosh(0.3, True, 1, int(at * 10)), A + at - 0.15, 0.4); mix(SFX, pop(1), A + at + 0.08, 0.5)
mix(SFX, pop(1), A + 1.9, 0.9); mix(SFX, chime(midi(93), 1, 1.0), A + 1.95, 0.45, 0.2, rev=0.4)
mix(SFX, boom(0.9, 1.0), END, 0.8, 0, rev=0.6)
mix(SFX, chime(midi(93), 1, 2.0), END, 0.6, 0, rev=0.8)

# ---------------- dialogue ----------------
def load(name):
    af = ['-af', 'highpass=f=320,lowpass=f=3500'] if name == 'op' else []  # the operator is on the phone
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'audio/line_{name}.mp3', *af, '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], capture_output=True, check=True)
    x = np.frombuffer(p.stdout, np.float32).copy(); x -= np.mean(x)
    x *= 0.13 / (np.sqrt(np.mean(x ** 2)) + 1e-6)
    n = min(int(0.012 * SR), len(x) // 4); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return x

GAIN = dict(d1=1.35, z1=1.35, op=1.25, d2=1.35, deni=1.15, n1=1.05, m1=1.4, z2=1.4, m2=1.35, n2=1.05)
REVERB = dict(d1=0.2, d2=0.2, m1=0.18, deni=0.14)
for name, gain in GAIN.items():
    mix(VOX, load(name), VO[name], gain, 0.0, rev=REVERB.get(name, 0.06))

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
