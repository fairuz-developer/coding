"""Soundtrack for 'Jangan Potong Reff-nya': synthesized music + SFX, with the recorded dialogue on top."""
import json, os, re, subprocess, wave
import numpy as np
from synth import *

TM = json.load(open('site/timing.json'))
VOICE = json.load(open('site/voice.json'))
VO, SC = TM['vo'], TM['scene']
# lines that are not recorded yet keep the same stand-in lengths as the picture
STAND = dict(d1=2.9, ad=3.1, d2=1.7, d3=2.9, zadi=2.2, n1=7.5, d4=2.2, camer=2.1, d5=1.0, n2=3.9)
dur = lambda name: VOICE[name]['dur'] if name in VOICE else STAND[name]

def word(name, pattern, frac):
    """Same rule as wordAt() in main.js."""
    w = next((x for x in VOICE.get(name, {}).get('words', []) if re.search(pattern, x[0], re.I)), None)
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

# ---------------- the song Daffa is listening to (original) ----------------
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

# 0 · cold open: the scream comes first, then the tape runs backwards
mix(SFX, boom(1.5, 2.0), 0.0, 0.95, 0, rev=0.4); mix(MUS, brass([45, 48, 51, 57], 1.15), 0.0, 1.1, 0, rev=0.5)
mix(SFX, airhorn(0.2), 0.0, 0.4); mix(SFX, zap(0.5, 0.5, 6), 0.02, 0.3)
rw = SC['ext'] - SC['rewind']
mix(SFX, scratch(1.0), SC['rewind'] - 0.04, 0.9)
for i in range(7): mix(SFX, slide(rw / 7, 500 + i * 170, 1300 + i * 260, 0.8), SC['rewind'] + i * rw / 7, 0.55, -0.6 + 0.2 * i)
mix(SFX, reverse_swell(rw, 1.0, 4), SC['rewind'], 0.5)

# 1-3 · rain, then the song: piano, strings and a sung line that climbs towards the chorus
rain(SC['ext'], SC['eye'], 1.0)
mix(SFX, thunder(1.0), SC['ext'] + 0.75, 0.7, -0.3, rev=0.4); mix(SFX, thunder(0.6, 1.6), SC['ext'] + 0.98, 0.5, 0.4, rev=0.4)
ballad(SC['ext'], SC['ad'], 1.0, 0.9)
line(SC['ext'] + SONG * 2, [(76, 1.5), (74, .5), (72, 1), (74, 1), (76, 1.5), (79, .5), (81, 3)], 1.0, until=SC['ad'])
rain(SC['eye'], SC['ad'], 0.45)
mix(SFX, riser(1.3, 1.0, 9), SC['ad'] - 1.3, 0.22)
for i in range(6): mix(MUS, piano(69 + [0, 3, 5, 7, 8, 12][i], 0.8, 1.0), SC['ad'] - 1.2 + i * 0.2, 0.9, 0, rev=0.5)
mix(SFX, chime(midi(96), 0.6, 0.9), SC['eye'] + 0.8, 0.35, -0.2, rev=0.6)  # the tear

# 4 · the advert smashes in
for ch in MUS: ch[int(SC['ad'] * SR):] *= 0
for ch in REV: ch[int(SC['ad'] * SR):int((SC['ad'] + 0.4) * SR)] *= 0.2
mix(SFX, boom(1.6, 1.5), SC['ad'], 0.9); mix(SFX, zap(0.7, 0.4, 2), SC['ad'], 0.5)
for k, at in enumerate((0.0, 0.22, 0.42)): mix(SFX, airhorn(0.16 if k < 2 else 0.45), SC['ad'] + at, 0.85)
step = 60 / 176 / 2; tune = [72, 76, 79, 84, 79, 76, 74, 77, 81, 86, 81, 77]
k = 0
while SC['ad'] + k * step < SC['shock'] - 0.03:
    at = SC['ad'] + k * step
    mix(MUS, square(tune[k % len(tune)], step * 0.9), at, 0.75, -0.3 if k % 2 else 0.3)
    if k % 2 == 0: mix(MUS, kick(), at, 0.75); mix(MUS, square(48, step), at, 0.8)
    else: mix(MUS, hat(True), at, 0.35, 0.2)
    k += 1
for at in VOICE.get('ad', {}).get('words', []): mix(SFX, pop(1), VO['ad'] + at[1], 0.55)

# 5 · the eyes: everything stops
for ch in MUS: ch[int(SC['shock'] * SR):int(SC['rage'] * SR)] *= 0
mix(SFX, boom(1.4, 1.6), SC['shock'], 0.95, 0, rev=0.4); mix(SFX, ping(2400, 1, 0.7), SC['shock'] + 0.02, 0.35, 0, rev=0.3)
for at in (0.22, 0.52): mix(MUS, heart(1.2), SC['shock'] + at, 1.0); mix(MUS, heart(0.8), SC['shock'] + at + 0.14, 1.0)

# 6 · rage
cut(SC['rage'], 12, 0.6); mix(SFX, riser(0.4, 1.0, 14), SC['rage'], 0.4)
mix(MUS, pad([midi(33), midi(34)], VO['d2'] - SC['rage'] + 0.2, 1.4), SC['rage'], 1.0)
mix(SFX, boom(1.3, 1.6), VO['d2'], 0.8, 0, rev=0.3); mix(MUS, brass([45, 48, 51], 0.6), VO['d2'], 1.0, 0, rev=0.4)
shout = word('d2', r'woy', 0.65)
mix(SFX, boom(1.7, 2.0), shout, 0.9, 0, rev=0.5); mix(MUS, brass([44, 47, 50, 56], 0.8), shout, 1.2, 0, rev=0.5); mix(SFX, wood(1.6), shout, 0.7)

# 7 · the phone: sneaky plucks, a tap, then the sad trombone
cut(SC['phone'], 17)
premium = word('d3', r'premium', 0.15); empty = word('d3', r'kosong', 0.8)
k = 0
while SC['phone'] + 0.15 + k * 0.3 < empty - 0.2:
    mix(MUS, pluck(midi([57, 60, 64, 63, 57, 60, 62, 61][k % 8]), 0.25, 1.3), SC['phone'] + 0.15 + k * 0.3, 0.6, -0.2 + 0.4 * (k % 2), rev=0.25); k += 1
mix(SFX, tick(1.4), premium, 0.9); mix(SFX, pop(1), premium + 0.04, 0.6); mix(SFX, whoosh(0.34, True, 1.0, 21), premium + 0.4, 0.45)
mix(SFX, boom(0.8, 1.0), empty, 0.6)
for i, (m, d) in enumerate(((58, 0.22), (57, 0.22), (56, 0.24), (55, 0.8))):
    mix(SFX, brass([m, m - 12], d + 0.05), empty + 0.35 + i * 0.24, 1.05, 0, rev=0.3)

# 8 · Zadi: cool bass and finger snaps
cut(SC['zadi'], 25)
k = 0
while SC['zadi'] + k * 0.32 < SC['flow'] - 0.1:
    at = SC['zadi'] + k * 0.32
    mix(MUS, bass(midi([33, 33, 40, 36, 38, 40, 43, 40][k % 8]), 0.3), at, 1.0)
    if k % 4 == 2: mix(MUS, wood(0.5), at, 0.6, 0.25, rev=0.35)
    mix(MUS, hat(False), at + 0.16, 0.2, -0.25); k += 1
chat_at = word('zadi', r'chat', 0.35)
for j, m in enumerate((88, 93, 96)): mix(SFX, chime(midi(m), 0.9, 1.1), chat_at + j * 0.08, 0.4, -0.3 + 0.3 * j, rev=0.5)

# 9 · how to order: the groove
mix(SFX, riser(0.8, 1.0, 29), SC['flow'] - 0.8, 0.35)
mix(SFX, boom(1.3, 2.0), SC['flow'], 0.8, 0, rev=0.4)
drums(SC['flow'], SC['sky'] - 0.15, True, True, 0.8)
bassline(SC['flow'], SC['sky'] - 0.15, 0.9)
arps(SC['flow'], SC['sky'] - 0.15, 0.55, 12, 0.25)
pads(SC['flow'], SC['sky'] - 0.15, 0.9)
for at, mine in zip(TM['chat'], (True, False, False, True, False, True, False)): msg(at, mine)
for at in (TM['chat'][1], TM['chat'][2], TM['chat'][4], TM['chat'][6]):
    for i in range(3): mix(SFX, tick(), at - 0.3 + i * 0.1, 0.2)
for at in (TM['chat'][0], TM['chat'][3], TM['chat'][5]): mix(SFX, chime(midi(91), 0.8, 0.8), at, 0.35, 0, rev=0.3)
for at in (word('n1', r'spotify', 0.02), word('n1', r'netflix', 0.12), TM['chat'][4], TM['chat'][4] + 0.3): mix(SFX, wood(0.8), at, 0.5); mix(SFX, pop(1), at + 0.02, 0.5)
ok = TM['chat'][6]
for i, m in enumerate((76, 80, 83, 88)): mix(SFX, chime(midi(m), 1, 1.0), ok + i * 0.08, 0.5, -0.3 + 0.2 * i, rev=0.4)

# 10 · premium: the song again, in full this time
for ch in MUS: ch[int((SC['sky'] - 0.1) * SR):] *= 0
mix(SFX, whoosh(0.7, True, 1.0, 33), SC['sky'] - 0.35, 0.8)
mix(SFX, boom(1.0, 1.8), SC['sky'], 0.6, 0, rev=0.6)
ballad(SC['sky'], SC['call'], 1.2, 1.5)
line(SC['sky'], [(79, .75), (81, .75), (84, 1.5), (83, .5), (81, 1), (79, 1)], 1.25, until=SC['call'])
drums(SC['sky'] + 0.1, SC['call'] - 0.1, True, False, 0.5, hats=False)
for j in range(9): mix(SFX, chime(midi([93, 96, 100, 98, 103, 96, 100, 105, 103][j]), 0.5, 0.9), SC['sky'] + 0.15 + j * 0.3, 0.22, -0.6 + 0.15 * j, rev=0.6)

# 11 · the video call
for ch in MUS: ch[int(SC['call'] * SR):] *= 0
for ch in REV: ch[int(SC['call'] * SR):int((SC['call'] + 0.3) * SR)] *= 0.2
mix(SFX, scratch(1.1), SC['call'] - 0.05, 0.95)
mix(SFX, ring_tone(0.32), SC['call'] + 0.06, 0.8)
for i in range(3): mix(SFX, cricket(), VO['camer'] + dur('camer') + 0.05 + i * 0.3, 0.6, 0.5, rev=0.3)
mix(MUS, pad([midi(33), midi(34), midi(45)], dur('camer') + 0.5, 1.2), VO['camer'] - 0.2, 0.9, 0, rev=0.5)
ask = word('camer', r'kapan', 0.7)
mix(SFX, boom(1.0, 1.2), ask, 0.7, 0, rev=0.4)
after = VO['camer'] + dur('camer')
mix(SFX, slide(1.1, 1500, 180), after + 0.05, 0.7, 0, rev=0.3)  # down he goes
mix(SFX, boom(0.9, 1.0), after + 0.02, 0.7); mix(SFX, wood(1.4), after + 0.02, 0.7)
mix(SFX, boom(1.4, 1.5), after + 0.42, 0.85, 0, rev=0.4); mix(MUS, brass([44, 47, 50], 0.6), after + 0.42, 1.0, 0, rev=0.4)
mix(SFX, boom(1.4, 1.2), VO['d5'], 0.85); mix(MUS, brass([56, 59, 62, 65], 0.55), VO['d5'], 1.1, 0, rev=0.3); mix(SFX, ping(2400, 1, 0.5), VO['d5'], 0.35)

# 12 · closing card
A, END = SC['cta'], TM['duration'] - 0.45
cut(A, 61)
mix(SFX, boom(1.4, 2.4), A + 0.1, 0.9, 0, rev=0.5)
for j, f in enumerate([1318, 1760, 2637]): mix(SFX, chime(f, 0.8, 1.8), A + 0.15 + j * 0.07, 0.4, -0.3 + 0.3 * j, rev=0.6)
drums(A + 0.1, END, True, True, 0.9)
bassline(A + 0.1, END, 0.95)
arps(A + 0.1, END, 0.6, 12, 0.25)
pads(A + 0.1, END, 1.0)
for at in (0.9, 1.1, 1.35, 1.6): mix(SFX, whoosh(0.3, True, 1, int(at * 10)), A + at - 0.15, 0.4); mix(SFX, pop(1), A + at + 0.08, 0.5)
mix(SFX, pop(1), A + 2.0, 0.9); mix(SFX, chime(midi(93), 1, 1.0), A + 2.05, 0.45, 0.2, rev=0.4)
mix(SFX, boom(0.9, 1.0), END, 0.8, 0, rev=0.6)
mix(SFX, chime(midi(93), 1, 2.0), END, 0.6, 0, rev=0.8)

# ---------------- dialogue ----------------
def load(name):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'audio/{name}.mp3', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], capture_output=True, check=True)
    x = np.frombuffer(p.stdout, np.float32).copy(); x -= np.mean(x)
    x *= 0.13 / (np.sqrt(np.mean(x ** 2)) + 1e-6)
    n = min(int(0.012 * SR), len(x) // 4); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return x

GAIN = dict(d2a=1.2, d1=1.25, ad=1.15, d2=1.2, d3=1.1, zadi=1.15, n1=1.0, d4=1.15, camer=1.2, d5=1.15, n2=1.0)
PAN = dict(ad=0.0, d3=-0.1, zadi=0.1)
for name, gain in GAIN.items():
    src = 'd2' if name == 'd2a' else name
    if not os.path.exists(f'audio/{src}.mp3'):
        print('missing voice line:', name); continue
    mix(VOX, load(src), VO[name], gain, PAN.get(name, 0.0), rev=0.3 if name == 'd1' else 0.06)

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
