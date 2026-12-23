# Episode 5 — "Jangan Potong Reff-nya" (Fawry Pay: Spotify & Netflix)

Durasi ±40 detik · 9:16 · 2160×3840 · 60 fps · gaya film anime (bar sinema, hujan, close-up mata, kamera bergerak)

**Tokoh:** Daffa, Zadi, Calon Mertua. Narator untuk bagian cara order.

| Detik | Adegan | Dialog / teks |
|---|---|---|
| 0–1,3 | HOOK: Daffa teriak ke kamera sambil nyodorin HP berisi iklan | "LAGI REFF-NYA, WOY!!" |
| 1,3–1,7 | Pita diputar mundur | 10 DETIK SEBELUMNYA |
| 1,7–3,8 | Malam hujan di Kairo, kamera masuk ke satu jendela | POV: lagi galau-galaunya… |
| 3,8–6,9 | Daffa galau di samping jendela, pakai headphone | ♪ "Kenapa... kamu pergi..." ♪ |
| 6,9–8,4 | Close-up mata, air mata jatuh, lagu naik menuju reff | ♪ …di saat aku— ♪ |
| 8,4–10,5 | Iklan super berisik memotong lagu | IKLAN!! "BELI SEKARANG! BELI! BELI! BELI!" |
| 10,5–11,2 | Close-up mata melotot | IKLAN?! |
| 11,2–13,6 | Daffa ngamuk | "LAGI REFF-NYA, WOY!!" |
| 13,6–17 | Mau upgrade Premium, bayar Fawry Pay, saldo 0 | "Mau Premium... tapi saldo Fawry gue kosong!" |
| 17–19,6 | Zadi santai nunjukin HP | "Santai. Chat Babeh Cell aja." |
| 19,6–27,5 | Cara order: ① Chat ② Kirim detail ③ Transfer | "Spotify atau Netflix, bayar pakai Fawry Pay! Chat Babeh Cell, kirim detailnya, transfer BCA atau Bank Jago. Beres!" · FAST RESPON · CASH KHUSUS ASYIR |
| 27,5–30,5 | Premium aktif: lagunya utuh, Daffa melayang di langit senja | "Akhirnya... tanpa iklan." |
| 30,5–34,4 | Video call masuk dari Calon Mertua | "Nak... maharnya kapan?" · IKLAN BISA DI-SKIP. CALON MERTUA? NGGAK. 💀 |
| 34,4–35,1 | Close-up mata | "HAH?! Pak?!" |
| 35,1–40 | Kontak: WhatsApp, grup, ORDER SEKARANG! | "Mau top up Fawry Pay? Babeh Cell aja! Order sekarang!" |

**Caption upload:** Lagi reff-nya malah kepotong iklan 😤 Spotify & Netflix bisa dibayar pakai Fawry Pay, Babeh Cell aja! Tag temen lo yang paling tukang galau 👇
#BabehCell #FawryPay #Spotify #Netflix #Masisir #AnimasiLucu

## Cara animasinya

Tokoh memakai jaring lentur (WebGL2, `site/puppet.js`): kepala, napas, rambut, mulut ikut suara, mata berkedip. Ditambah kamera yang bergerak pelan, lapisan hujan, bokeh, awan, garis kecepatan, dan bar sinema (`site/main.js`).

## Render ulang

```
python3 -m http.server 8765 --bind 127.0.0.1      # dari folder babeh-cell-ad
K=2 node v6/render.mjs 0 2400                     # frame 4K 60 fps
cd v6 && python3 audio.py                         # audio/mix.wav
```

Waktu adegan dan suara ada di `site/timing.json`.
