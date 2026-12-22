# Episode 3 — "Calon Mertua Nelpon" (pulsa)

Durasi 39 detik · 9:16 · 4K (2160×3840) dan 1080p HD · 30 fps · bahasa Indonesia santai.

Tokoh: Ucup, Calon Mertua (Bapak), Dul (saingan), operator, narator.

| Waktu | Adegan | Suara |
|---|---|---|
| 0.0–2.1 | **Hook.** Bapak berpeci menatap dan menunjuk ke kamera. "KAMU SERIUS SAMA ANAK SAYA?!" | Bapak |
| 2.1–5.5 | Ucup keringetan menjawab di telepon (panggilan keluar dari Ucup). | Ucup: "Serius, Pak! Saya tuh… enggak—" |
| 5.5–8.9 | Telepon putus. "PULSA HABIS!" · sisa pulsa 0. | Operator: "Maaf, pulsa Anda tidak mencukupi." |
| 8.9–12.7 | SMS dari Bapak: "Oh, ENGGAK? Ya sudah. Besok…" | Bapak |
| 12.7–16.0 | Bayangan Ucup: Dul di pelaminan, ruh Ucup melayang. "GAGAL NIKAH GARA-GARA PULSA" | Bapak: "Dul saya suruh melamar." |
| 16.0–22.3 | WiFi masih nyala → chat Babeh Cell: all operator, TF BCA / Bank Jago, cash khusus Asyir. | Narator |
| 22.3–25.2 | Pulsa masuk, Ucup nelpon lagi. | Ucup: "Enggak main-main, Pak! Saya serius!" |
| 25.2–30.2 | Kali ini **Bapak yang nelpon balik**, terharu. | Bapak: "Alhamdulillah… kalau begitu, maharnya cukup…" |
| 30.2–33.4 | Pulsa Bapak habis. "CUKUP APA, PAK?!" | Ucup: "Cukup apa, Pak?! Paaak!" |
| 33.4–39.0 | Kartu penutup: logo, WhatsApp, grup + QR, ORDER SEKARANG. | Narator: "Pulsa habis? Babeh Cell aja! Order sekarang!" |

Logo di atas sepanjang video, `tiktok:babehh.cell` tipis di bagian bawah.

## Saran unggah

- Caption: **Menurut lo maharnya cukup apa? 👇**
- Unggah file 4K (atau 1080p HD), lalu aktifkan "Unggah HD" / "Izinkan unggahan berkualitas tinggi" di TikTok.

## Catatan

- Suara dibuat dengan ElevenLabs paket gratis. Periksa hak pakai komersialnya sebelum video dipakai beriklan.
- Gambar karakter dan latar dibuat dengan AI (Figma), lalu dipotong dan diperbesar. Musik dan efek suara dibuat sendiri lewat kode.

## Membuat ulang

Dari folder `babeh-cell-ad/`:

```bash
python3 -m http.server 8765 --bind 127.0.0.1 &
(cd v4 && python3 audio.py)
K=2 node v4/render.mjs 0 1170
cd v4 && mkdir -p out
V="scale=flags=lanczos:in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p"
ENC="-c:v libx264 -preset slow -profile:v high -crf 17 -maxrate 14M -bufsize 28M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -ar 44100 -movflags +faststart"
A="volume=-3.5dB,alimiter=limit=0.55:attack=2:release=40:level=disabled"
ffmpeg -y -framerate 30 -i frames/f_%05d.jpg -i audio/mix.wav -t 39 -vf "$V" $ENC -af "$A" out/BABEH_CELL_Calon_Mertua_4K.mp4
ffmpeg -y -framerate 30 -i frames/f_%05d.jpg -i audio/mix.wav -t 39 -vf "scale=1080:1920:${V#scale=}" $ENC -af "$A" out/BABEH_CELL_Calon_Mertua_1080p_HD.mp4
```
