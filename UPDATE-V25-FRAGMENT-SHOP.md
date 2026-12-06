# Update V25: Fragment, Shop, Profil Stream, banner GIF

## Yang baru
- **Banner GIF** di atas tab Stream (`public/stream/fragment-banner.gif`, 640x360, 60 frame). Kotak angka di pojok kanan atas gambar ditimpa saldo fragment asli. Mode "kurangi gerak" memakai `fragment-banner-still.png`. Ketuk banner = buka Shop.
- **Fragment** (`fragments/`): dompet per akun di `fragments/{uid}`.
  - Nonton: 1 fragment per 300 detik waktu nonton yang terhitung (anime, donghua, drakor, dracin). Maks 60/hari.
  - Baca komik: 2 fragment per chapter baru dibaca sampai >= 90% (dan terbuka >= 15 detik). Maks 30/hari.
- **Hadiah harian**: pop-up muncul sekali per sesi saat tab Stream dibuka kalau hadiah hari ini belum diambil. Hari berturut-turut: 5, 5, 10, 10, 15, 15, 30 fragment, lalu mulai lagi; lompat hari = mulai dari 1. Hari dihitung WIB. Dompet punya field baru `dr` (hari klaim terakhir) dan `st` (urutan); dompet lama tetap jalan.
- **Shop**: jual border (`frames/`) dan efek profil (`profile-fx/`). Beli sekali, tanpa refund. Harga bawaan: border 300, efek 500.
- **Profil Stream** (`streamProfiles/{uid}`): terpisah dari profil publik. Punya bio sendiri, border + efek yang dipasang (hanya yang sudah dibeli), jumlah fragment, chapter dibaca, waktu nonton. Tombol "Profil Stream" ada di profil publik siapa pun dan di bawah banner.
- **Panel Founder -> tab Shop**: harga tiap barang. Kosong = bawaan, `x` = tidak dijual. Tab Anggota punya tombol **Fragment** untuk memberi/mengurangi saldo.

## Deploy
1. Publish `firestore.txt` sebagai Firestore Rules (blok baru: `fragments`, `users/{u}/inventory`, `streamProfiles`, dan `config/shop`).
2. Deploy ulang (cache service worker `alya-anime-v23-level`).
3. Founder: Panel Founder -> Shop -> atur harga -> Simpan.

## Catatan keamanan (penting)
Project ini tidak punya backend Firestore (tanpa Admin SDK), jadi klien menulis saldo sendiri. Rules membatasi: laju tulis, batas harian (hari dihitung dari jam server WIB), invarian `bal = earned - spent`, harga harus sama dengan `config/shop`, dan saldo harus turun persis sebesar harga dalam batch yang sama dengan pembelian. Ini mencegah saldo dikarang lewat console, tetapi pemain yang sengaja curang masih bisa mengisi sampai batas harian. Kalau fragment nanti bernilai uang, pindahkan penambahan ke route server.

Angka di `fragments/model.mjs` dan `firestore.txt` harus sama. `tests/fragments.test.mjs` menjaganya.

## Belum dilakukan
Lihat `LANJUT-FRAGMENT.md`.