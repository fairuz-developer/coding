# Langit Kairo

Gim dunia terbuka 3D di peramban tentang Fairuz, mahasiswa Indonesia yang baru tiba di Al-Azhar, Kairo. Jalan kaki, menyetir, dan mengikuti cerita dari hari pertama kuliah sampai kelulusan.

![Menyetir di Jalan Al-Azhar saat matahari terbenam](docs/menyetir.webp)

## Menjalankan

Tidak ada proses build. Gim ini harus dibuka lewat server lokal, bukan dengan klik dua kali pada `index.html`:

```
python3 -m http.server 8080
```

Lalu buka <http://localhost:8080>. Butuh peramban dengan WebGL 2 (Chrome, Edge, Safari, atau Firefox terbaru).

## Isi

- Enam misi cerita, dengan pilihan jawaban yang memengaruhi bagian akhir
- Kota yang bisa dijelajahi bebas: Masjid Al-Azhar, Midan Al-Hussein, Khan el-Khalili, Darb al-Atrak, Downtown, Taman Al-Azhar, dan tepi Sungai Nil
- Delapan jenis kendaraan, lalu lintas, pejalan kaki, radio, siang dan malam
- Dua belas lembar manuskrip tersembunyi berisi catatan sejarah
- Pekerjaan berulang: mengantar pesanan warung dan tanya jawab dengan Syekh

## Kontrol

| Komputer | Fungsi |
| --- | --- |
| W A S D | Jalan, atau gas, rem, dan belok saat menyetir |
| Shift | Lari |
| Tetikus | Memutar kamera |
| E | Bicara, ambil, lanjutkan dialog |
| F | Naik atau turun kendaraan |
| Spasi | Rem tangan |
| H, R | Klakson, ganti radio |
| M, Esc | Peta, jeda |

Di ponsel, geser sisi kiri layar untuk bergerak dan sisi kanan untuk memutar kamera. Tombol aksi muncul saat dibutuhkan.

Kualitas grafis dipilih otomatis dan bisa diubah di Jeda, Pengaturan.

## Susunan kode

| Berkas | Isi |
| --- | --- |
| `js/main.js` | Titik masuk, siklus bingkai, kualitas, simpanan |
| `js/city.js`, `js/sky.js`, `js/post.js` | Kota, langit dan cahaya, efek layar |
| `js/people.js`, `js/cars.js` | Karakter dan kerumunan, kendaraan dan lalu lintas |
| `js/player.js`, `js/input.js` | Pemain, kamera, kontrol |
| `js/missions.js`, `js/director.js` | Naskah misi, alat adegan dan tujuan |
| `js/world.js`, `js/nav.js`, `js/ui.js`, `js/audio.js` | Warga dan kegiatan, peta dan GPS, antarmuka, suara |
| `tools/aset` | Skrip pengubah aset karakter dan tekstur |
| `tools/uji` | Uji otomatis: bot yang memainkan misi |

Menambah misi cukup dengan menambah satu entri di `MISSIONS` pada `js/missions.js`.

Contoh menjalankan uji (butuh Playwright): `M=0 Q=rendah node tools/uji/buka.mjs misi.mjs`

## Lisensi pihak ketiga

- Karakter, hewan, dan gerakan: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), lisensi MIT (`assets/chars/LICENSE.md`)
- [three.js](https://threejs.org), lisensi MIT (`vendor/three/LICENSE`)
- Huruf Lalezar dan Cairo, SIL Open Font License 1.1 (`assets/fonts`)

Kota, kendaraan, tekstur, musik, dan suara dibuat dengan kode di proyek ini. Tokoh dan toko di dalam cerita adalah rekaan.
