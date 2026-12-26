# Video promo 4U Group: "Pesan yang Nggak Terkirim"

30 detik, 1080×1920, 60 fps. Seorang mahasiswi di Kairo gagal mengirim "Bu, aku kangen…" karena pulsa habis, kurir 4U datang, warna kota kembali, Ibunya membalas, lalu layanan, daftar harga, dan kontak. Ada dialog bersuara untuk mahasiswi (Nara), kurir, dan Ibu, dengan gerak bibir dan subtitle.

> **Suara di `voice/` hanya contoh.** Dibuat dengan ElevenLabs paket gratis, yang tidak boleh dipakai komersial. Sebelum video dipakai pelanggan, rekam ulang dengan paket berbayar (atau suara orang) lalu timpa berkas dengan nama yang sama.

## Render

Butuh Node, Playwright, ffmpeg, serta Python dengan numpy dan Pillow.

```
python3 video-4u/art/split.py && python3 video-4u/art/prep.py   # siapkan gambar (sekali saja)
node video-4u/render.cjs                                        # hasil: video-4u/out/video.mp4
node video-4u/render.cjs --stills 2,8,23                        # cek adegan tanpa render penuh
```

## Mengubah isi

| Yang diubah | Berkas |
| --- | --- |
| Harga, layanan, nomor WA, area tausil | `data.js` |
| Tulisan cerita, urutan dan gerak adegan, letak mulut | `scenes.js` |
| Jadwal dialog, kata di subtitle | `dialog.py` |
| Suara dialog | `voice/*.mp3` (`n` = Nara, `k` = kurir, `i` = Ibu) |
| Musik dan efek suara | `audio.py` |
| Gambar karakter dan latar | `art/raw/` |

`voice.js` dibuat otomatis oleh `dialog.py` (dijalankan juga oleh `render.cjs`). Kalau suara diganti, sesuaikan waktu kata di `dialog.py` supaya subtitle tetap pas.

## Asal bahan

- Gambar anime: dibuat dengan AI di Figma, karakter orisinal.
- Logo: dari poster 4U Group.
- Suara dialog: ElevenLabs (`eleven_v4`), contoh non-komersial.
- Musik dan efek suara: disintesis oleh `audio.py`, tanpa sampel.
- Huruf Poppins dan Playfair Display: SIL Open Font License (`fonts/`).
