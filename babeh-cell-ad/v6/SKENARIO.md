# Episode 5 — "Jangan Potong Reff-nya" (Fawry Pay: Spotify & Netflix)

Durasi ±40 detik · 9:16 · 2160×3840 · 60 fps · gaya film anime (bar sinema, hujan, close-up mata, kamera bergerak)

**Tokoh:** Daffa, Zadi, Calon Mertua. Narator untuk bagian cara order.

| Detik | Adegan | Dialog / teks |
|---|---|---|
| 0–1,7 | HOOK: Daffa teriak ke kamera sambil nyodorin HP berisi iklan | "LAGI REFF-NYA, WOY!!" |
| 1,7–2 | Pita diputar mundur | 10 DETIK SEBELUMNYA |
| 2–3,9 | Malam hujan di Kairo, kamera masuk ke satu jendela | POV: lagi galau-galaunya… |
| 3,9–7 | Daffa galau di samping jendela, pakai headphone | ♪ "Kenapa... kamu pergi..." ♪ |
| 7–8,4 | Close-up mata, air mata jatuh, lagu naik menuju reff | ♪ …di saat aku— ♪ |
| 8,4–10,5 | Iklan super berisik memotong lagu | IKLAN!! "BELI SEKARANG! BELI! BELI! BELI!" |
| 10,5–11,2 | Close-up mata melotot | IKLAN?! |
| 11,2–13,4 | Daffa ngamuk | "LAGI REFF-NYA, WOY!!" |
| 13,4–17,4 | Mau upgrade Premium, bayar Fawry Pay, saldo 0 | "Mau Premium... tapi saldo Fawry gue kosong!" |
| 17,4–19,9 | Zadi santai nunjukin HP (tanpa suara, balon dialog) | "Santai. Chat Babeh Cell aja." |
| 19,9–28,2 | Cara order: ① Chat ② Kirim detail ③ Transfer | "Spotify atau Netflix, bayar pakai Fawry Pay! Chat Babeh Cell, kirim detailnya, transfer BCA atau Bank Jago. Beres!" · FAST RESPON · CASH KHUSUS ASYIR |
| 28,2–31,1 | Premium aktif: lagunya utuh, Daffa melayang di langit senja | "Yeees! Nyala lagi!" |
| 31,1–34,9 | Video call masuk dari Calon Mertua | "Kamu serius sama anak saya?!" · IKLAN BISA DI-SKIP. CALON MERTUA? NGGAK. 💀 |
| 34,9–35,5 | Close-up mata | "HAH?!" |
| 35,5–40,4 | Kontak: WhatsApp, grup, ORDER SEKARANG! | "Babeh Cell aja! Order sekarang!" |

**Caption upload:** Lagi reff-nya malah kepotong iklan 😤 Spotify & Netflix bisa dibayar pakai Fawry Pay, Babeh Cell aja! Tag temen lo yang paling tukang galau 👇
#BabehCell #FawryPay #Spotify #Netflix #Masisir #AnimasiLucu

## Suara

Baris Daffa, Calon Mertua, dan narator penutup sebagian diambil dari rekaman episode 1, 3, dan 4 (suara karakter yang sama), lihat `reuse_voices.py`.

## Cara animasinya

Tokoh memakai jaring lentur (WebGL2, `site/puppet.js`): kepala, napas, rambut, mulut ikut suara, mata berkedip. Ditambah kamera yang bergerak pelan, lapisan hujan, bokeh, awan, garis kecepatan, dan bar sinema (`site/main.js`).

## Render ulang

```
python3 -m http.server 8765 --bind 127.0.0.1      # dari folder babeh-cell-ad
K=2 node v6/render.mjs 0 2424                     # frame 4K 60 fps
cd v6 && python3 reuse_voices.py                  # baris yang diambil dari rekaman episode lama
python3 audio.py                                  # audio/mix.wav (masih di folder v6)
```

Waktu adegan dan suara ada di `site/timing.json`.
