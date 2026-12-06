# V23: efek profil bergambar (poster + judul + deskripsi ala Discord)

## WAJIB: publish ulang `firestore.txt`
Id baru `reaching-hands`, `solar-seraph`, `moon-scales` ditambahkan ke `pfxOk` (field tetap `profileEffect`, opasitas `profileEffectOpacity`).

## Yang baru
- Pengaturan profil > **Efek profil**: pratinjau profil di atas ikut berubah langsung saat efek dipilih (belum disimpan), grid poster + judul, nama dan deskripsi efek terpilih, tombol **Batalkan** / **Simpan efek**, dan **Tanpa efek**.
- 3 efek (animasi WebP 450x880, rasio sama dengan Discord): Tangan dari Kegelapan, Fajar Seraf, Timbangan Bulan.
- Animasi mulai dari awal tiap profil dibuka lagi (salinan blob baru per tampil, tanpa unduh ulang).
- Overlay menempel di atas kartu profil, lebarnya mengikuti kartu (maks 450px), tampil di profil penuh dan pratinjau. Tidak menangkap sentuhan.
- Efek tetap beranimasi di mode hemat. Hanya pengaturan sistem "kurangi gerak" yang menampilkan frame diam (`*-still.webp`).

## Berkas
Baru: `profile-fx/registry.mjs`, `profile-fx/profile-fx.css`, `public/profile-fx/*` (efek, still, poster).
Diubah: `lib/chat.js` (`fxOverlay`, `fxSec`), `app/layout.js`, `firestore.txt`.
Tambah efek lagi: lihat komentar di `profile-fx/registry.mjs`.