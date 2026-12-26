# Episode 8 — "Empat HP, Nol Pulsa" (Pulsa all operator)

Durasi ±42 detik · 9:16 · 2160×3840 · 60 fps · gaya anime komedi

**Tokoh:** Daffa, Deni, Maulana, Zadi, kurir (digambar lewat kode), suara operator. Narator untuk cara bayar dan penutup.

| Detik | Adegan | Dialog / teks |
|---|---|---|
| 0–3,3 | HOOK: hujan, kurir pergi bawa ayam, Deni nangis | AYAM KITA MAU PERGI 😭 · "Bertahanlah! Jangan tinggalin gue!" |
| 3,3–5,4 | Miskol dari kurir + SMS | "Pulsa saya cukupnya buat miskol doang" · ⏰ 05:00 |
| 5,4–6,4 | Daffa kaget | "APA?!" |
| 6,4–12,3 | Empat orang telepon balik, empat operator menolak | "Sisa pulsa Anda tidak mencukupi." · SEMUA NOL! |
| 12,3–14,8 | Maulana ngigau sambil tidur | "chat Babeh Cell aja." → 💡 BABEH CELL! ALL OPERATOR |
| 14,8–23,4 | Cara bayar: ① Chat ② Kirim nomor + nominal ③ Transfer | "Chat Babeh Cell, kirim nomor dan nominalnya, transfer BCA atau Bank Jago. Cash juga bisa, khusus daerah Asyir!" |
| 23,4–25,4 | Empat pulsa masuk | TING! ×4 |
| 25,4–28,1 | HP kurir diserbu empat panggilan | SATU-SATU, BANG!! |
| 28,1–30,3 | Kotak ayam datang | "Yeees!" |
| 30,3–31,6 | Kotak dibuka, isinya tulang | "HAH?!" · TINGGAL TULANG?! |
| 31,6–33,2 | Daffa menuduh | "Ngaku! Lo, ya?!" |
| 33,2–37,2 | Maulana merem, mulutnya belepotan sambal | "Lah, gue tidur dari tadi, sumpah!" · BARANG BUKTI 🍗 |
| 37,2–42,2 | Kontak: WhatsApp, grup, QR | "Pulsa habis? Babeh Cell aja! Order sekarang!" |

**Caption upload:** Ayamnya udah di bawah, pulsanya yang nggak ada 😭 Isi pulsa all operator? Babeh Cell aja! Tag temen lo yang suka ngabisin lauk duluan 👇
#BabehCell #PulsaAllOperator #Masisir #AnimasiLucu

## Aset dan biaya

Episode ini dibuat tanpa kredit berbayar (tidak ada gambar, video, atau suara AI baru).

- Tokoh dan latar: dipakai ulang dari episode 7.
- Kurir, motor, kotak ayam, ayam, tulang: digambar lewat kode di `site/main.js`.
- Suara: semua potongan rekaman episode 5–8, disusun oleh `voices.py` (suara operator untuk Deni, Maulana, dan Zadi dibedakan nadanya).
- Musik dan efek: disintesis oleh `synth.py` dan `audio.py`.

## Render ulang

```
python3 -m http.server 8765 --bind 127.0.0.1      # dari folder babeh-cell-ad
K=2 node v9/render.mjs 0 2532                     # frame 4K 60 fps
cd v9 && python3 voices.py                        # potong rekaman jadi baris + data gerak mulut
python3 audio.py                                  # audio/mix.wav (masih di folder v9)
```

Waktu adegan dan suara ada di `site/timing.json`.
