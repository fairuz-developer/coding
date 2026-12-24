# Episode 6 — "3 Menit Tanpa WiFi" (Khot Ardi)

Durasi ±42 detik · 9:16 · 2160×3840 · 60 fps · gaya anime komedi (drama kiamat, manga panel, close-up, kamera bergerak)

**Tokoh:** Daffa, Deni, Maulana, Zadi. Narator untuk cara bayar dan penutup.

| Detik | Adegan | Dialog / teks |
|---|---|---|
| 0–2,8 | HOOK: rumah gelap, satu lilin, empat orang compang-camping seperti penyintas kiamat | HARI KE-47 tanpa WiFi · "Kita... nggak akan selamat." |
| 2,8–5,2 | Musik mati. Zadi nunjukin timer | "Daf... baru tiga menit." |
| 5,2–5,6 | Pita diputar mundur | 3 MENIT SEBELUMNYA |
| 5,6–7,2 | Empat panel: semua lagi santai main HP | santai, internet lancar |
| 7,2–8 | Lampu router berubah merah | PIIP… INTERNET PUTUS |
| 8–8,9 | Empat wajah muncul satu-satu | !!! |
| 8,9–12,4 | Deni CPR router, monitor jadi 0 Mbps | "Bertahanlah! Jangan tinggalin gue!" |
| 12,4–13,5 | Daffa cabut-colok kabel | CABUT! COLOK! percobaan ke-47 |
| 13,5–14,4 | Maulana tidur, ada balon ingus | Maulana: mode hemat daya |
| 14,4–15,7 | Terpaksa ngobrol, hening, jangkrik | krik… krik… |
| 15,7–19,4 | Deni mellow, piano | "Daf... yang makan Indomie lo kemarin... gue." |
| 19,4–20,5 | Daffa kaget | "APA?!" |
| 20,5–25 | Maulana ngigau | "Khot Ardi belum dibayar kali... chat Babeh Cell aja." |
| 25–31,3 | Cara bayar: ① Chat ② Kirim nomor ③ Transfer | "Bayarnya gampang! Transfer Bank BCA, transfer Bank Jago, atau cash khusus daerah Asyir." |
| 31,3–32,1 | Lampu router hijau, paduan suara | TING! |
| 32,1–33,7 | Semua selebrasi, Maulana tetap tidur | "NYALAAA!!" |
| 33,7–37 | Daffa noleh pelan ke Deni | "Den. Indomie gue. Ganti." |
| 37–37,7 | Deni beku | … 💀 |
| 37,7–42,2 | Kontak: WhatsApp, grup, QR | "Babeh Cell aja! Order sekarang!" |

**Caption upload:** Baru 3 menit WiFi mati udah berasa kiamat 😭 Khot Ardi belum dibayar? Babeh Cell aja! Tag temen serumah lo yang paling panik 👇
#BabehCell #KhotArdi #Masisir #AnimasiLucu

**Anggapan yang dipakai:** Khot Ardi = tagihan telepon rumah tempat internet menumpang (belum dibayar → internet putus), dan pembeli cukup mengirim nomor Khot Ardi-nya.

## Suara

Daffa, Deni, Zadi, dan Maulana direkam baru (satu rekaman per tokoh, dipotong per baris). Narator memakai rekaman lama: cara bayar dari episode 1 (`../audio/vo_E.mp3`), penutup dari episode 5 (`audio/n2.mp3`).

## Render ulang

```
python3 -m http.server 8765 --bind 127.0.0.1      # dari folder babeh-cell-ad
K=2 node v7/render.mjs 0 2532                     # frame 4K 60 fps
cd v7 && python3 voices.py                        # potong rekaman jadi baris + data gerak mulut
python3 audio.py                                  # audio/mix.wav (masih di folder v7)
```

Waktu adegan dan suara ada di `site/timing.json`.
