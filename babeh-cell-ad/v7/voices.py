"""Cut episode 6's lines out of the recorded takes and write word timings + lip-sync envelopes.

One take per speaker holds all of that speaker's lines. Narrator lines reuse takes from earlier
episodes (audio/vo_E.mp3 from episode 1; v7/audio/n2.mp3 is a copy of v6/audio/n2.mp3).
Run from this folder: python3 voices.py
"""
import json, subprocess
import numpy as np

# name: (source, cut from, cut to, words with their times in the SOURCE file)
LINES = {
    'd1': ('audio/take_daffa.mp3', .05, 2.50, [('Kita...', .16, .84), ('nggak', 1.04, 1.20), ('akan', 1.28, 1.52), ('selamat.', 1.60, 2.04)]),
    'd2': ('audio/take_daffa.mp3', 2.92, 3.80, [('APA?!', 3.04, 3.54)]),
    'd3': ('audio/take_daffa.mp3', 4.48, 5.80, [('NYALAAA!!', 4.60, 5.56)]),
    'd4': ('audio/take_daffa.mp3', 6.72, 9.72, [('Den.', 6.84, 7.11), ('Indomie', 7.79, 8.20), ('gue.', 8.22, 8.45), ('Ganti.', 9.17, 9.53)]),
    'deni1': ('audio/take_deni.mp3', .33, 3.62, [('Bertahanlah!', .84, 1.60), ('Jangan', 2.08, 2.32), ('tinggalin', 2.40, 2.80), ('gue!', 3.08, 3.45)]),
    'deni2': ('audio/take_deni.mp3', 4.70, 8.30, [('Daf...', 4.80, 5.11), ('yang', 5.66, 5.76), ('makan', 5.84, 6.08), ('Indomie', 6.16, 6.44), ('lo', 6.48, 6.56), ('kemarin...', 6.64, 7.23), ('gue.', 7.66, 8.12)]),
    'zadi': ('audio/take_zadi.mp3', 0, 2.20, [('Daf...', .15, .54), ('baru', 1.01, 1.20), ('tiga', 1.28, 1.44), ('menit.', 1.52, 1.85)]),
    'maul': ('audio/take_maulana.mp3', 0, 4.24, [('Khot', .17, .40), ('Ardi', .48, .80), ('belum', .88, 1.04), ('dibayar', 1.12, 1.76), ('kali...', 1.80, 2.27), ('chat', 2.81, 2.96), ('Babeh', 3.04, 3.28), ('Cell', 3.36, 3.52), ('aja.', 3.60, 3.99)]),
    'n1': ('../audio/vo_E.mp3', 0, 6.16, [('Bayarnya', 0, .40), ('gampang!', .48, .96), ('Transfer', 1.03, 1.60), ('Bank', 1.66, 1.92), ('BCA,', 2.08, 2.88), ('transfer', 2.95, 3.52), ('Bank', 3.57, 3.76), ('Jago,', 3.80, 4.24), ('atau', 4.34, 4.72), ('cash', 4.78, 5.04), ('khusus', 5.08, 5.36), ('daerah', 5.41, 5.68), ('Asyir.', 5.76, 6.16)]),
    'n2': ('audio/n2.mp3', 0, 2.70, [('Babeh', .06, .38), ('Cell', .46, .70), ('aja!', .78, 1.34), ('Order', 1.66, 1.90), ('sekarang!', 1.98, 2.70)]),
}

data = {}
for name, (src, a, b, words) in LINES.items():
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ss', str(a), '-to', str(b), '-f', 'f32le', '-ar', '44100', '-ac', '1', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, np.float32).copy()
    n = int(0.01 * 44100); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-b:a', '192k', f'audio/line_{name}.mp3'], input=x.tobytes(), check=True)
    env = np.array([np.sqrt(np.mean(x[i:i + 882] ** 2)) for i in range(0, len(x), 441)])  # 100 values per second
    env = np.clip(env / (np.percentile(env, 95) + 1e-6), 0, 1)
    data[name] = dict(dur=round(len(x) / 44100, 3), env=[int(v * 99) for v in env],
                      words=[[w, round(s - a, 3), round(e - a, 3)] for w, s, e in words])
    print(name, data[name]['dur'], ' '.join(w for w, _, _ in words))
json.dump(data, open('site/voice.json', 'w'), separators=(',', ':'))
