# Update V54: animasi scroll + kursor pembangun halaman (halaman depan)

Berkas: `login-preview/login-preview.js`, `login-preview/login-preview.css` (bagian V54 di paling bawah), `app/no-motion.css`, `tests/landing-scroll.test.mjs`.

## Yang baru
- **Muncul saat di-scroll**: judul, teks, tombol, jendela aplikasi, panel fitur (kiri/kanan selang-seling), kartu "Masih banyak lagi", dan ajakan daftar masuk dari bawah/samping/zoom. Isi panel (pesan chat, chip, kartu, avatar voice, statistik profil) muncul berurutan.
- **Kursor berjalan**: tiga kursor (Alya, Sasuke, Founder) bergaya editor kolaborasi. Saat sebuah bagian masuk layar, satu kursor berjalan ke sana, klik, muncul kotak pilihan berwarna, lalu elemennya "jadi". Seolah-olah halaman dibangun sambil di-scroll. Saat tidak ada tugas, kursor melayang pelan dan ikut terseret arah scroll.
- Bar progres scroll di bawah header, bayangan header setelah scroll, parallax stiker hero, pita genre berjalan, dan kartu melayang naik-turun halus.
- Menu Chat/Stream/Profil/Voice sekarang scroll halus.

## Kursor di dasar halaman
- Saat scroll mencapai dasar halaman, ketiga kursor tenggelam satu per satu: meluncur pelan ke bawah layar sambil miring, mengecil, dan memudar.
- Saat scroll naik lagi (sekitar 170px dari dasar), kursor muncul dari atas layar dengan efek jatuh (gravitasi, memantul kecil dua kali, selisih waktu antar kursor) lalu kembali melayang.
- Atur di `login-preview.js` (blok `sunk` / `c.fall` di fungsi `frame`: ambang 30 dan 170 px, gravitasi 2700, pantulan .36) dan `login-preview.css` (`.lp-cur.off`, `.lp-cur.fall`).

## Cara kerja singkat
- Elemen yang muncul memakai kelas `lp-rv` dan `data-rv` (`u` naik, `l` dari kiri, `r` dari kanan, `z` zoom). Tambah `lp-rv` ke elemen baru di halaman depan kalau mau ikut animasi.
- Anak yang muncul berurutan: daftar selektor `STAGGER` di `login-preview.js`.
- Kursor, nama, dan warnanya: konstanta `CUR` di `login-preview.js`.
- Semua animasi hanya aktif bila JS memasang `.lp-anim`; mati otomatis di perangkat dengan `prefers-reduced-motion`. Tanpa JS, semua konten tetap tampil.
- Bagian yang sudah lewat di atas layar (scroll cepat atau lompat lewat menu) dimunculkan langsung, antrean kursor yang menunggu lebih dari 1,5 detik juga dimunculkan, jadi tidak ada konten yang tertinggal kosong.
- Perulangan animasi berhenti sendiri saat halaman depan tersembunyi (sudah login) atau tab tidak terlihat.
- `app/no-motion.css`: `.lp-page` ditambahkan ke daftar pengecualian. Animasi di aplikasi setelah login tetap mati seperti sebelumnya, form login (di luar `.lp-page`) juga tidak berubah.

## Tidak diubah
Form login (#lf, #le, #lp, #t1, #t2, ...), logika Firebase/Supabase, tema warna, dan semua halaman setelah login.
