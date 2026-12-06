# Update V27: halaman Profil sendiri (tab bawah, ikon orang)

## Yang baru
- Tab **Profil** (ikon orang) di menu bawah, paling kanan. Menu bawah HP jadi 7 kolom: Beranda, Stream, Dracin, Musik, Chat, Lainnya, Profil.
- Halaman Profil mengikuti tema aplikasi (putih, hitam, pastel, gelap) lewat variabel warna bawaan. Tata letaknya mengikuti screenshot acuan.
  - Banner di atas (atau gradasi bawaan), tombol **Upload/Ganti banner** dan **Hapus banner** di pojok banner.
  - Avatar besar dengan **border (bingkai + efek animasi)** dan **efek profil** yang dipasang; tombol kamera di avatar untuk **upload foto**.
  - Pil Level + peringkat, nama dengan nametag, @username, badge role, bio, email disamarkan dengan tombol mata untuk menampilkan.
  - Tombol atas: **Lihat Profile** (profil publik), **Edit** (nama, username, bio), ikon gear (semua pengaturan).
  - Kartu **Fragment** (saldo asli, tombol Shop) menggantikan "Gabung VIP" karena aplikasi ini tidak punya VIP.
  - **SOSIAL**: Pesan, Komunitas, Status, Timeline. **STREAM**: Profil Stream, Shop, Info & Update.
  - **TAMPILAN**: Personalisasi (nametag), Border Avatar, Efek Profil, Banner Profil, Warna Latar, Bubble Chat, Tema Aplikasi. Tiap kartu membuka kategori pengaturan itu langsung (`settings(indeks)`).
  - Halaman ikut berubah langsung saat foto, banner, border, efek, atau nama diganti.
- Warna teks, kartu, dan tombol memakai variabel tema (`--ink`, `--soft`, `--chip`, `--line`), jadi terbaca di semua tema.
- Menu "Profil" di "•••" beranda tetap membuka profil publik seperti sebelumnya.

## Tidak ada yang perlu dipublish
Tidak ada koleksi atau field baru. Foto dan banner memakai field `photo` dan `banner` yang sama. `firestore.txt` tidak berubah.

## Deploy
Deploy ulang (cache service worker `alya-anime-v23-level`).

## Berkas
Baru: `profile-page/{profile-page.js,model.mjs,profile-page.css}`, `tests/profile-page.test.mjs`.
Diubah: `lib/chat.js` (tab, cabang halaman, `settings(indeks)`, refresh), `app/layout.js`, `public/sw.js`.

## Belum ada
Teman, Family, Pasangan, dan Panggilan di screenshot acuan tidak ada di aplikasi ini (belum ada datanya di Firestore), jadi tidak dibuat. Kalau mau, itu fitur terpisah.