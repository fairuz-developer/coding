"""Dialog: jadwal tiap baris suara, pengolahan audionya, dan data gerak bibir.

python3 dialog.py  -> menulis voice.js (dipakai scenes.js untuk bibir dan subtitle).
audio.py memakai modul ini untuk mencampur suara dengan musik.

PENTING: file di voice/ dibuat dengan ElevenLabs paket GRATIS, hanya untuk contoh
(tidak boleh dipakai komersial). Sebelum dipakai pelanggan, rekam ulang dengan
paket berbayar lalu timpa file yang namanya sama.
"""
import json
import os
import subprocess

import numpy as np

SR = 48000
FPS = 60
HERE = os.path.dirname(os.path.abspath(__file__))

# t = detik mulai di video, tempo = percepatan (nada tetap), sub = posisi y subtitle
# (None = tanpa subtitle karena teksnya sudah tampil di adegan).
# words = (kata, mulai, selesai) menurut waktu di file asli.
LINES = [
    dict(id='n2', who='nara', t=1.10, tempo=1.05, sub=None, words=[
        ('Bu…', 0.16, 0.88), ('aku', 1.20, 1.44), ('kangen.', 1.52, 2.40)]),
    dict(id='n3', who='nara', t=4.05, tempo=1.18, sub=1590, words=[
        ('Loh,', 0.08, 0.48), ('gagal?', 0.64, 1.34), ('Yah…', 1.76, 2.44), ('pulsaku', 2.56, 3.04), ('habis!', 3.12, 4.10)]),
    dict(id='k1', who='kurir', t=7.65, tempo=1.08, sub=None, words=[
        ('Tenang!', 0.29, 0.96), ('4U', 1.12, 1.68), ('datang!', 1.84, 2.55)]),
    dict(id='n4', who='nara', t=11.80, tempo=1.10, sub=1700, words=[
        ('Alhamdulillah,', 0.29, 1.56), ('terkirim!', 1.76, 2.72)]),
    dict(id='i1', who='ibu', t=14.30, tempo=1.06, sub=None, words=[
        ('Ibu', 0.20, 0.40), ('juga', 0.48, 0.80), ('kangen,', 0.84, 1.39), ('Nak.', 1.41, 2.00),
        ('Jaga', 2.22, 2.40), ('kesehatan,', 2.48, 3.16), ('ya.', 3.20, 3.55)]),
    dict(id='n5', who='nara', t=17.75, tempo=1.10, sub=1640, words=[
        ('Iya,', 0.16, 0.44), ('Bu.', 0.48, 1.04), ('Aku', 1.28, 1.52), ('sayang', 1.60, 2.00), ('Ibu.', 2.08, 2.66)]),
    dict(id='k2', who='kurir', t=20.15, tempo=1.24, sub=1815, words=[
        ('Pulsa', 0.07, 0.40), ('semua', 0.48, 0.64), ('operator,', 0.72, 1.48), ('Wi-Fi,', 1.60, 2.24),
        ('listrik,', 2.32, 3.00), ('air,', 3.12, 3.52), ('gas,', 3.60, 3.96), ('semua', 4.08, 4.40), ('bisa!', 4.48, 5.14)]),
    dict(id='k3', who='kurir', t=26.65, tempo=1.00, sub=None, words=[
        ('Chat', 0.08, 0.24), ('admin', 0.32, 0.64), ('4U', 0.76, 1.12), ('sekarang!', 1.20, 2.03)]),
]


def bounds(line):
    """Potongan file asli yang dipakai (jeda kosong di awal dan akhir dibuang)."""
    return max(0.0, line['words'][0][1] - 0.04), line['words'][-1][2] + 0.10


def load(line, target_db=-17.0):
    """Suara satu baris: mono float 48 kHz, sudah dipotong, dipercepat, dan disamakan volumenya."""
    a, b = bounds(line)
    path = os.path.join(HERE, 'voice', line['id'] + '.mp3')
    chain = f"atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,highpass=f=85,atempo={line['tempo']}"
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', chain, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    sig = np.frombuffer(raw, dtype='<f4').astype(np.float64).copy()
    hop = SR // 100
    frames = np.sqrt(np.mean(sig[: len(sig) // hop * hop].reshape(-1, hop) ** 2, axis=1))
    active = frames[frames > frames.max() * 0.1]
    sig *= 10 ** (target_db / 20) / np.sqrt(np.mean(active ** 2))
    sig = np.tanh(sig / 0.9) * 0.9  # pembatas puncak yang lembut
    n = int(0.012 * SR)
    sig[:n] *= np.linspace(0, 1, n)
    sig[-n:] *= np.linspace(1, 0, n)
    return sig


def mouth_curve(sig):
    """Bukaan mulut 0..1 per frame video, mengikuti keras-pelannya suara."""
    total = int(np.ceil(len(sig) / SR * FPS)) + 1
    rms = np.zeros(total)
    for k in range(total):
        c = int(k / FPS * SR)
        win = sig[max(0, c - int(0.012 * SR)): c + int(0.025 * SR)]
        rms[k] = np.sqrt(np.mean(win ** 2)) if len(win) else 0.0
    ref = np.percentile(rms[rms > rms.max() * 0.08], 90)
    v = np.clip(rms / ref, 0, 1)
    v[v < 0.14] = 0
    v = v ** 0.8
    for k in range(1, total):  # buka cepat, tutup agak pelan
        v[k] = v[k] * 0.75 + v[k - 1] * 0.25 if v[k] > v[k - 1] else max(v[k], v[k - 1] * 0.62)
    return v


def main():
    out = []
    for line in LINES:
        sig = load(line)
        a, _ = bounds(line)
        rel = lambda x: round((x - a) / line['tempo'], 3)
        out.append(dict(id=line['id'], who=line['who'], t=line['t'], dur=round(len(sig) / SR, 3), sub=line['sub'],
                        words=[[w, rel(s), rel(e)] for w, s, e in line['words']],
                        env=[round(float(x), 2) for x in mouth_curve(sig)]))
        print(f"{line['id']} {line['who']:6s} {line['t']:6.2f} - {line['t'] + len(sig) / SR:6.2f}")
    with open(os.path.join(HERE, 'voice.js'), 'w', encoding='utf-8') as f:
        f.write('// Dibuat otomatis oleh dialog.py, jangan diubah manual.\n')
        f.write('window.VOICE = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    main()
