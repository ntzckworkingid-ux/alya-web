# Update V37: Upload APNG (khusus Panel Founder)

Digabung: wayu152 + wayu153 (V36 Nameplate Shop), lalu APNG ditambahkan di **Panel Founder -> Item** saja (border avatar, efek profil, nameplate, dan versi diam).

- File APNG diunggah langsung apa adanya (tanpa canvas/konversi), jadi animasinya utuh. MIME `image/apng` / file `.apng` otomatis dikirim sebagai `image/png` (isi file tidak diubah).
- Batas ukuran item tetap `ITEM_MAX_MB` (10 MB) di `lib/chat.js`; batas server 8 MB untuk gambar (`MAX_IMAGE_BYTES` di `lib/server/media.mjs`). Kalau APNG di atas 8 MB, naikkan nilai server itu.
- Server (`lib/server/media.mjs`) menerima deklarasi MIME `image/apng` sebagai PNG; isi tetap divalidasi lewat magic bytes.
- Upload foto profil, banner, chat, dan lainnya TIDAK berubah.

Berkas berubah: `lib/chat.js`, `lib/server/media.mjs`, `public/sw.js` (cache `alya-anime-v28-apng`).
