# Alya Community V5 — Chat persistence & Timeline

## Chat pribadi
- Menyimpan cache urutan percakapan per UID di localStorage.
- Listener Firestore dipasang sekali per akun; tidak lagi mengosongkan daftar ketika timestamp server belum tersedia.
- Jika room lama tidak memiliki metadata yang lengkap, aplikasi mengambil timestamp pesan terakhir sebagai pemulihan.
- Cache tidak mengubah hak akses dan tidak menyimpan isi riwayat chat; pesan tetap di Firestore.

## Timeline (versi awal)
- Posting teks, foto, GIF, feed scroll, like per akun, komentar, balas komentar satu tingkat, bagikan URL, hapus postingan sendiri.
- Balasan komentar satu tingkat. Belum ada sistem report, blokir, bookmark, maupun deep-link otomatis ke postingan.
- Fitur Timeline perlu aturan Firestore baru dari `firestore.txt`.

## Pemasangan
1. Deploy project ini ke hosting.
2. Salin rules dari `firestore.txt` ke Firebase Console > Firestore Database > Rules, lalu publish.
3. Uji dengan dua akun; kirim pesan, tutup browser, buka lagi dan cek urutannya.
4. Uji posting, like, komentar dan balasan pada dua akun.

Belum diuji end-to-end pada Firebase maupun perangkat Android; pemeriksaan sintaks JavaScript sudah lolos.