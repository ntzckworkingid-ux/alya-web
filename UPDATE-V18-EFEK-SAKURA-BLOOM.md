# V18: efek profil baru "Sakura Bloom" (dari GIF, gaya Discord)

## WAJIB: publish ulang `firestore.txt`
Id efek baru `sakura-bloom` ditambahkan ke `pfxOk`. Tanpa publish, Firestore menolak menyimpan efek ini.

## Isi
- GIF aslinya tidak transparan (latar abu-abu bertitik), jadi latarnya dihapus dan diubah jadi WebP animasi transparan: `public/effects/sakura-bloom.webp` (12 frame, loop). Gambar diam untuk mode hemat / kurangi gerak: `public/effects/sakura-bloom.png`.
- Muncul di menu Efek Profil (grid + kartu pratinjau), di profil, dan di pratinjau Pengaturan. Bunga di sudut kanan atas dengan kelopak berguguran, tampil di belakang isi profil, bisa dipakai di mode terang dan gelap.
- Slider intensitas tetap berfungsi (mengatur kepekatan efek).
- Kode: `profile-effect/registry.js` (kind baru `image`), `profile-effect/picker.js` + `picker.css`, `lib/chat.js` (`profileEffectOverlay`), `firestore.txt`, `tests/showcase.test.mjs`.
- Menambah efek gambar lain: taruh WebP transparan di `public/effects/`, tambah satu baris `kind: "image"` di `registry.js`, tambahkan id di `pfxOk`.