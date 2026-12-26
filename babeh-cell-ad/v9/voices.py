"""Episode 8 uses no new recordings: every line is cut from lines recorded for earlier episodes.

Splices the pieces, shifts the pitch where the operators differ, and writes audio/line_*.mp3 plus
site/voice.json (word timings and lip-sync envelopes). Run from this folder: python3 voices.py
"""
import json, subprocess
import numpy as np

SR = 44100
OP = '../v8/audio/line_op.mp3'
# name: (pieces [(file, from, to, [(word, start, end) in that file])], pitch, tempo)
TAIL = [('tidak', 2.16, 2.40), ('mencukupi.', 2.46, 3.09)]
LINES = {
    'hook': ([('../v7/audio/line_deni1.mp3', .40, 3.29, [('Bertahanlah!', .51, 1.27), ('Jangan', 1.75, 1.99), ('tinggalin', 2.07, 2.47), ('gue!', 2.75, 3.12)])], 1, 1),
    'apa': ([('../v7/audio/line_d2.mp3', 0, .88, [('APA?!', .12, .62)])], 1, 1),
    'op1': ([(OP, .98, 3.20, [('Sisa', 1.04, 1.28), ('pulsa', 1.36, 1.60), ('Anda', 1.68, 2.08), *TAIL])], 1, 1),
    'op2': ([(OP, 2.12, 3.15, TAIL)], 1.12, 1.08),
    'op3': ([(OP, 2.12, 3.15, TAIL)], 0.86, 1.08),
    'op4': ([(OP, 2.12, 3.15, TAIL)], 1.26, 1.08),
    'idea': ([('../v7/audio/line_maul.mp3', 2.70, 4.10, [('chat', 2.81, 2.96), ('Babeh', 3.04, 3.28), ('Cell', 3.36, 3.52), ('aja.', 3.60, 3.99)])], 1, 1),
    'n1': ([('../v8/audio/line_n1.mp3', 0, 8.20, 'n1')], 1, 1),
    'yes': ([('../v6/audio/d4.mp3', .15, 1.34, [('Yeees!', .24, 1.24)])], 1, 1),
    'hah': ([('../v6/audio/d5.mp3', 0, .56, [('HAH?!', .10, .42)])], 1, 1),
    'ngaku': ([('../v5/audio/d1.mp3', .02, .76, [('Ngaku!', .08, .68)]), ('../v5/audio/d1.mp3', 2.40, 3.08, [('Lo,', 2.48, 2.72), ('ya?!', 2.80, 3.04)])], 1, 1),
    'sumpah': ([('../v5/audio/maul.mp3', .05, 3.55, [('Lah,', .14, .56), ('gue', .88, 1.04), ('tidur', 1.12, 1.60), ('dari', 1.64, 1.84), ('tadi,', 1.88, 2.48), ('sumpah!', 2.56, 3.50)])], 1, 1),
    'n2': ([('../v8/audio/line_n2.mp3', 0, 3.39, 'n2')], 1, 1),
}
OLD = json.load(open('../v8/site/voice.json'))

def decode(args):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', *args, '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], capture_output=True, check=True).stdout, np.float32).copy()

def fade(x, s=0.008):
    n = min(int(s * SR), len(x) // 4); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return x

data = {}
for name, (pieces, pitch, tempo) in LINES.items():
    chunks, words, offset = [], [], 0.0
    for src, a, b, ws in pieces:
        if isinstance(ws, str): ws = OLD[ws]['words']
        x = fade(decode(['-i', src, '-ss', str(a), '-to', str(b)]))
        words += [(w, offset + s - a, offset + e - a) for w, s, e in ws]
        chunks.append(x); offset += len(x) / SR
    x = np.concatenate(chunks)
    if pitch != 1 or tempo != 1:
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'rubberband=pitch={pitch}:tempo={tempo}', '-f', 'f32le', '-'], input=x.tobytes(), capture_output=True, check=True).stdout, np.float32).copy()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '192k', f'audio/line_{name}.mp3'], input=x.tobytes(), check=True)
    env = np.array([np.sqrt(np.mean(x[i:i + 882] ** 2)) for i in range(0, len(x), 441)])  # 100 values per second
    env = np.clip(env / (np.percentile(env, 95) + 1e-6), 0, 1)
    data[name] = dict(dur=round(len(x) / SR, 3), env=[int(v * 99) for v in env], words=[[w, round(s / tempo, 3), round(e / tempo, 3)] for w, s, e in words])
    print(f'{name:7s} {data[name]["dur"]:5.2f}', ' '.join(w for w, _, _ in words))
json.dump(data, open('site/voice.json', 'w'), separators=(',', ':'))
