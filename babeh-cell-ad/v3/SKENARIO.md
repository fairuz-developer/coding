# BABEH CELL — Episode 2: "Emak Mau Ngomong Penting…"

Animasi anime 9:16 (1080×1920), 38,5 detik. Logo di atas, `tiktok:babehh.cell` (font tipis) di bawah.
Layanan yang diangkat: **Tajdid WiFi & Idhofi**.

## Karakter
- **Ucup**: anak rantau, tokoh dari episode 1.
- **Emak**: ibunya Ucup, sayang tapi galak, ujung-ujungnya nanya mantu.

## Alur

| Waktu (dtk) | Adegan | Dialog / VO | Teks utama di layar |
|---|---|---|---|
| 0,0 – 3,7 | **Hook.** Video call hangat dari Emak, mendadak macet dan glitch | Emak: "Nak… Emak mau ngomong penting…" | EMAK MAU NGOMONG PENTING… → WIFI PUTUS! |
| 3,7 – 8,7 | **Panik.** Ucup teriak, cek router, naik kursi cari sinyal | Ucup: "Mak? Mak?! Waduh, WiFi-nya mati!" | MAK?! → WIFI MATI!! → SINYAL, MANA SINYAL?! |
| 8,7 – 12,6 | **Bayangan Ucup.** Emak raksasa marah, petir, Ucup jadi batu | Emak: "Oh, Emak dimatiin, ya?!" | AWAS JADI MALIN KUNDANG! |
| 12,6 – 15,2 | **Eureka.** Ingat Babeh Cell, logo menghantam layar | Ucup: "Tenang… ada Babeh Cell!" | TENANG! → BABEH CELL! |
| 15,2 – 22,4 | **Solusi lewat chat.** Fast respon, bayar TF BCA / Bank Jago, cash khusus Asyir | Narator: "WiFi habis? Chat Babeh Cell! Bisa transfer, cash juga bisa, khusus daerah Asyir." | FAST RESPON • TAJDID WIFI & IDHOFI • CASH KHUSUS ASYIR |
| 22,4 – 26,7 | **WiFi nyala.** Call tersambung lagi, ternyata yang "penting" itu… | Emak: "Yang penting itu… kapan pulang bawa mantu?" | KAPAN BAWA MANTU?! |
| 26,7 – 31,8 | **Twist.** Ucup pura-pura sinyal jelek | Ucup: "Krrzz… halo, Mak? Sinyalnya jelek… krrzz…" | SINYAL PURA-PURA JELEK 😂 |
| 31,8 – 38,5 | **CTA.** Logo, layanan, WhatsApp, QR grup | Narator: "WiFi mati? Babeh Cell aja! Order sekarang!" | ORDER SEKARANG! |

## Kontak di layar penutup
- WhatsApp: **+62 852-1966-2235** (https://wa.me/6285219662235)
- Grup: https://chat.whatsapp.com/H4rhh8KTTG9HfQmtvax6r5
- TikTok: **babehh.cell**

## Caption posting (saran)
> Emak mau ngomong penting… eh WiFi malah putus 😭 Untung ada Babeh Cell! Tajdid WiFi & Idhofi fast respon, bisa TF BCA / Bank Jago (cash khusus daerah Asyir). Yang penting ternyata… mantu 😂
> Order: wa.me/6285219662235
> #BabehCell #TajdidWifi #Idhofi #AnakRantau

## Catatan produksi
- Gambar karakter dan latar: AI (Figma). Suara: AI (ElevenLabs). Musik dan efek suara: dibuat dari kode (`synth.py`, `audio.py`).
- Paket gratis ElevenLabs kemungkinan tidak mencakup lisensi komersial; cek sebelum dipakai untuk iklan berbayar.

## Render ulang
```bash
python3 -m http.server 8765 --bind 127.0.0.1        # dari folder babeh-cell-ad
node v3/render.mjs 0 1155                           # frame ke v3/frames
cd v3 && python3 audio.py                           # audio/mix.wav
ffmpeg -y -framerate 30 -i frames/f_%05d.jpg -i audio/mix.wav -t 38.5 -c:v libx264 -preset medium -crf 20 \
  -maxrate 12M -bufsize 24M -pix_fmt yuv420p -af "volume=-3.5dB,alimiter=limit=0.55:attack=2:release=40:level=disabled" \
  -c:a aac -b:a 224k -ar 44100 -movflags +faststart out/BABEH_CELL_Emak_Mau_Ngomong_9x16.mp4
```

## Versi 4K dan 1080p HD
Setelah server jalan dan `audio/mix.wav` ada:
```bash
K=2 node v3/render.mjs 0 1155     # frame 2160×3840 ke v3/frames
cd v3
# 4K. Untuk 1080p HD: tambahkan 1080:1920: tepat setelah "scale="
ffmpeg -y -framerate 30 -i frames/f_%05d.jpg -i audio/mix.wav -t 38.5 \
  -vf "scale=flags=lanczos:in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libx264 -preset slow -profile:v high -crf 17 -maxrate 14M -bufsize 28M \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -af "volume=-3.5dB,alimiter=limit=0.55:attack=2:release=40:level=disabled" \
  -c:a aac -b:a 256k -ar 44100 -movflags +faststart out/BABEH_CELL_Emak_Mau_Ngomong_4K.mp4
```
