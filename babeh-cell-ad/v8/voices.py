"""Cut episode 7's lines out of the recorded takes and write word timings + lip-sync envelopes.

One take per speaker holds all of that speaker's lines. Run from this folder: python3 voices.py
"""
import json, subprocess
import numpy as np

# name: (source, cut from, cut to, words with their times in the SOURCE file)
LINES = {
    'd1': ('audio/take_daffa.mp3', .05, 1.35, [('Maulana', .16, .56), ('mana?!', .64, 1.10)]),
    'd2': ('audio/take_daffa.mp3', 2.38, 4.00, [('SEKARANG', 2.48, 2.88), ('BANGET,', 3.00, 3.32), ('MBAK?!', 3.36, 3.80)]),
    'z1': ('audio/take_zadi.mp3', 0, 1.30, [('Masih', .08, .40), ('tidur.', .48, 1.12)]),
    'z2': ('audio/take_zadi.mp3', 2.98, 4.25, [('Ujiannya', 3.09, 3.44), ('besok.', 3.60, 4.03)]),
    'deni': ('audio/take_deni.mp3', 0, 2.85, [('Dia', 1.00, 1.10), ('bakal', 1.12, 1.44), ('ngulang,', 1.52, 2.04), ('Daf!', 2.08, 2.69)]),
    'm1': ('audio/take_maulana.mp3', 0, 1.75, [('TUNGGUIN', .09, .57), ('GUEEE!', .65, 1.56)]),
    'm2': ('audio/take_maulana.mp3', 3.70, 5.30, [('Besok', 3.90, 4.10), ('miskol', 4.17, 4.49), ('lagi', 4.61, 4.81), ('ya...', 4.89, 5.09)]),
    'op': ('audio/take_op.mp3', 0, 3.20, [('Maaf.', .08, .79), ('Sisa', 1.04, 1.28), ('pulsa', 1.36, 1.60), ('Anda', 1.68, 2.08), ('tidak', 2.16, 2.40), ('mencukupi.', 2.46, 3.09)]),
    'n1': ('audio/take_narator.mp3', 0, 8.20, [('Chat', .08, .24), ('Babeh', .32, .56), ('Cell,', .64, 1.00), ('kirim', 1.20, 1.44), ('nomor', 1.56, 1.84), ('dan', 1.92, 2.00), ('nominalnya,', 2.08, 2.76), ('transfer', 2.88, 3.36), ('BCA', 3.52, 4.16), ('atau', 4.24, 4.56), ('Bank', 4.64, 4.80), ('Jago.', 4.88, 5.27), ('Cash', 5.55, 5.76), ('juga', 5.84, 6.00), ('bisa,', 6.08, 6.47), ('khusus', 6.75, 7.04), ('daerah', 7.12, 7.44), ('Asyir!', 7.52, 8.03)]),
    'n2': ('audio/take_narator.mp3', 9.25, 12.67, [('Pulsa', 9.30, 9.60), ('habis?', 9.68, 10.16), ('Babeh', 10.36, 10.64), ('Cell', 10.72, 10.88), ('aja!', 10.96, 11.43), ('Order', 11.65, 11.92), ('sekarang!', 12.00, 12.66)]),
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
