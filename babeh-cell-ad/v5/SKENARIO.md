# Episode 4 — "Sidang Kuota" (WiFi)

Durasi 39,2 detik · 9:16 · 2160×3840 · 60 fps

**Tokoh:** Daffa (hakim sekaligus pelaku), Deni, Maulana, Zadi.

| Detik | Adegan | Dialog / teks |
|---|---|---|
| 0–3,2 | HOOK: Daffa gebrak meja di bawah lampu interogasi, nunjuk ke kamera | "Ngaku! Siapa yang ngabisin kuota?! Lo, ya?!" |
| 3,2–6 | Tersangka #1: Deni | "Sumpah, Daf! Gue cuma buka WhatsApp doang!" |
| 6–8,1 | Barang bukti #1: drakor 12 episode | "Drakor dua belas episode?!" |
| 8,1–11,6 | Tersangka #2: Maulana, ngantuk lalu melek | "Lah, gue tidur dari tadi, sumpah!" |
| 11,6–14,3 | Barang bukti #2: update game semalaman | "Tidur?! Game lo update semalaman!" |
| 14,3–18,4 | Zadi yang dari tadi diam nunjukin riwayat panggilan | "Daf... ini video call siapa, enam jam?" |
| 18,4–21,9 | Daffa garuk kepala → palu hakim | "Itu... demi masa depan." · PELAKUNYA: HAKIMNYA SENDIRI 💀 |
| 21,9–29,2 | Kuota 0 → Babeh Cell → chat order Idhofi | "Kuota ludes? Isi Idhofi di Babeh Cell! Fast respon, bisa transfer, cash khusus daerah Asyir." |
| 29,2–31,6 | WiFi nyala lagi, semua lompat | "Yeees! Nyala lagi!" |
| 31,6–33,9 | Notifikasi: Zadi mengunduh 12 GB | "Zadiiii!!" |
| 33,9–39,2 | Kontak: WhatsApp, grup, ORDER SEKARANG! | "Kuota WiFi ludes? Babeh Cell aja! Order sekarang!" |

**Caption upload:** Sidang kuota paling panas se-kontrakan 😭 Pelakunya di luar dugaan. Kuota WiFi ludes? Babeh Cell aja! Tag temen serumah lo yang paling rakus kuota 👇
#BabehCell #Idhofi #WiFi #Masisir #AnimasiLucu

## Cara animasinya

Setiap tokoh adalah jaring lentur (WebGL2, `site/puppet.js`): kepala menoleh dan mengangguk, dada bernapas, rambut tertinggal sedikit, tangan bisa menyodok ke kamera. Mulut mengikuti volume suara, mata berkedip.

## Render ulang

```
python3 -m http.server 8765 --bind 127.0.0.1      # dari folder babeh-cell-ad
K=2 node v5/render.mjs 0 2352                     # frame 4K 60 fps
cd v5 && python3 audio.py                         # audio/mix.wav
```

Waktu adegan dan suara ada di `site/timing.json`.
