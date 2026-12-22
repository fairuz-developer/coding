# Skrip aset

Hanya diperlukan bila ingin membuat ulang isi `assets/`. Gim tidak memakainya saat berjalan.

- `conv.mjs`: mengubah FBX Microsoft Rocketbox menjadi `assets/chars/*.json`. Jalankan dari folder ini, dengan tautan `rb` yang menunjuk ke folder `Assets` Rocketbox dan `npm i three` di folder ini.
- `tex.py`: mengubah tekstur karakter ke WebP. Lokasi Rocketbox diatur lewat variabel `ROCKETBOX`.
- `bake.mjs`, lalu `post.py`: menggambar tekstur kota, papan nama, dan toko, lalu menulisnya ke `assets/tex/`.
