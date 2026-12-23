"""Fill lines of episode 5 with takes already recorded for earlier episodes (same speaker voices).

Cuts each clip into audio/{name}.mp3 and adds its word timings and lip-sync envelope to site/voice.json.
Run from this folder: python3 reuse_voices.py
"""
import json, subprocess
import numpy as np

# name: (source take, cut from, cut to, words as heard in the SOURCE file)
LINES = {
    'd4': ('../v5/audio/yes.mp3', 0.0, None, [('Yeees!', .24, 1.24), ('Nyala', 1.36, 1.76), ('lagi!', 1.92, 2.45)]),
    'camer': ('../v4/audio/b1.mp3', 0.0, None, [('Kamu', .08, .32), ('serius', .40, .88), ('sama', .92, 1.12), ('anak', 1.16, 1.28), ('saya?!', 1.36, 1.61)]),
    'd5': ('../v2/audio/u1.mp3', .54, 1.10, [('HAH?!', .64, .96)]),
    'n2': ('../v5/audio/n2.mp3', 1.62, None, [('Babeh', 1.68, 2.0), ('Cell', 2.08, 2.32), ('aja!', 2.40, 2.96), ('Order', 3.28, 3.52), ('sekarang!', 3.60, 4.32)]),
}

data = json.load(open('site/voice.json'))
for name, (src, a, b, words) in LINES.items():
    path = f'audio/{name}.mp3'
    trim = ['-ss', str(a)] + (['-to', str(b)] if b else [])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, *trim, '-b:a', '192k', path], check=True)
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ar', '44100', '-ac', '1', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, np.float32)
    env = np.array([np.sqrt(np.mean(x[i:i + 882] ** 2)) for i in range(0, len(x), 441)])  # 100 values per second
    env = np.clip(env / (np.percentile(env, 95) + 1e-6), 0, 1)
    data[name] = dict(dur=round(len(x) / 44100, 3), env=[int(v * 99) for v in env],
                      words=[[w, round(s - a, 3), round(e - a, 3)] for w, s, e in words])
    print(name, data[name]['dur'], ' '.join(w for w, _, _ in words))
json.dump(data, open('site/voice.json', 'w'), separators=(',', ':'))
