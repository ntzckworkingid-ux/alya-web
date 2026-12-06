# Notifikasi push ke HP (walau app tertutup)

Cara kerja: tiap perangkat yang menyalakan **Notifikasi** (Pengaturan atau menu akun) menyimpan langganannya di Firestore `pushSubs`. Saat founder menekan "Kirim ke semua" di tab Broadcast, halaman memanggil `/api/push`; server membaca daftar langganan memakai token founder (rules hanya mengizinkan founder) dan mengirim lewat Web Push.

## Langkah wajib
1. `npm install` (ada dependensi baru: `web-push`).
2. Di Vercel, Settings, Environment Variables, tambah **`VAPID_PRIVATE_KEY`** (nilainya kamu dapat di chat, JANGAN dimasukkan ke GitHub atau file proyek). Opsional: `VAPID_SUBJECT` = `mailto:emailmu@contoh.com`. Lalu Redeploy.
3. Publish ulang `firestore.txt` (ada blok baru `pushSubs`).
4. Kunci publik sudah diisi di `lib/setting.js` (`push.vapidPublicKey`). Kalau mau ganti pasangan kunci: `npx web-push generate-vapid-keys`, isi public di setting.js dan private di env.

## Catatan
- Hanya jalan di build production (service worker tidak aktif saat `npm run dev`) dan lewat HTTPS.
- Tiap anggota harus menyalakan toggle Notifikasi dan mengizinkan notifikasi di browser. Yang belum, hanya melihat kartu di dalam app.
- iPhone: wajib iOS 16.4+ dan situs dipasang lewat "Tambahkan ke Layar Utama" (PWA). Android/Chrome langsung bisa.
- Kalau app sedang terbuka dan terlihat, notifikasi sistem sengaja tidak muncul (kartu di dalam app sudah tampil) supaya tidak dobel.
- Perangkat yang sudah tidak valid dihapus otomatis dari daftar saat pengiriman.
- Keluar akun melepas perangkat dari akun itu.