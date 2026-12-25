# Episode 7 — "Ujian 10 Menit Lagi" (Pulsa all operator)

Durasi ±42 detik · 9:16 · 2160×3840 · 60 fps · gaya anime komedi

**Tokoh:** Daffa, Deni, Maulana, Zadi, suara operator. Narator untuk cara bayar dan penutup.

| Detik | Adegan | Dialog / teks |
|---|---|---|
| 0–2,4 | HOOK: Maulana ngorok, alarm berdering, hitungan mundur | UJIAN 10 MENIT LAGI ⏰ |
| 2,4–5,9 | Depan kampus, Daffa panik, Zadi datar | "Maulana mana?!" · "Masih tidur." |
| 5,9–7,4 | Chat WhatsApp centang satu | BANGUN!!! · UJIAN WOY!! |
| 7,4–11 | Telepon biasa, operator yang angkat | "Maaf. Sisa pulsa Anda tidak mencukupi." |
| 11–12,9 | Daffa meledak | "SEKARANG BANGET, MBAK?!" |
| 12,9–16,2 | Deni nangis, bayangan foto wisuda tanpa Maulana | "Dia bakal ngulang, Daf!" |
| 16,2–16,9 | Ide | 💡 BABEH CELL! |
| 16,9–25,3 | Cara bayar: ① Chat ② Kirim nomor + nominal ③ Transfer | "Chat Babeh Cell, kirim nomor dan nominalnya, transfer BCA atau Bank Jago. Cash juga bisa, khusus daerah Asyir!" |
| 25,3–26,1 | Pulsa masuk | TING! |
| 26,1–27,6 | HP Maulana berdering, panggilan ke-37 | KRIIIIING!!! |
| 27,6–28,6 | Maulana melek | UJIAN?!?! |
| 28,6–32,6 | Lari anime di jalanan sambil bawa guling | "TUNGGUIN GUEEE!" |
| 32,6–35,3 | Sampai gerbang, ngos-ngosan | Zadi: "Ujiannya besok." |
| 35,3–37,3 | Maulana tidur lagi di tempat | "Besok miskol lagi ya..." |
| 37,3–42,2 | Kontak: WhatsApp, grup, QR | "Pulsa habis? Babeh Cell aja! Order sekarang!" |

**Caption upload:** Tipe temen yang baru bangun kalau ditelpon 37 kali 😭 Pulsa all operator? Babeh Cell aja! Tag temen lo yang paling susah dibangunin 👇
#BabehCell #PulsaAllOperator #Masisir #AnimasiLucu

## Suara

Semua baris episode ini direkam baru (satu rekaman per tokoh, dipotong per baris oleh `voices.py`).

## Render ulang

```
python3 -m http.server 8765 --bind 127.0.0.1      # dari folder babeh-cell-ad
K=2 node v8/render.mjs 0 2532                     # frame 4K 60 fps
cd v8 && python3 voices.py                        # potong rekaman jadi baris + data gerak mulut
python3 audio.py                                  # audio/mix.wav (masih di folder v8)
```

Waktu adegan dan suara ada di `site/timing.json`.
