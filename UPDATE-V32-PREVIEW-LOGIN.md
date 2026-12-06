# Update V32: halaman depan (landing) ala Discord di halaman login

- Folder `login-preview/` (login-preview.js + login-preview.css), dipasang di `components/Chat.js` dan diimpor di `app/layout.js`.
- Bar atas: logo + nama di kiri, tombol **Masuk** di kanan atas.
- Judul besar, deskripsi, tombol **Pasang Aplikasi** di tengah (memakai prompt pasang PWA; kalau tidak tersedia muncul petunjuk manual; iOS dapat petunjuk Safari; tombol hilang kalau sudah dibuka sebagai aplikasi).
- Tombol "Daftar gratis" membuka form di tab Daftar.
- Pratinjau HP dengan 3 tab (Chat, Stream, Profil), kartu fitur, dan ajakan daftar di bagian bawah.
- Form login asli (id #lf, #le, #lp, #t1, #t2, dst) tidak diubah; sekarang tampil sebagai jendela saat Masuk/Daftar diketuk, ditutup dengan tombol X, klik latar, atau Esc. Jendela terbuka otomatis kalau ada pesan galat login.
- Ajakan pasang bawaan lib/chat.js disembunyikan selama halaman depan tampil.
- Statis, tanpa animasi (sesuai no-motion.css). Layar "Akses diblokir" tidak berubah.
