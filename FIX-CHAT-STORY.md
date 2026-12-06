# Perbaikan Chat dan Reply Story

- Percakapan pribadi diurutkan berdasarkan `updatedAt` terbaru dari Firestore. Kontak tanpa percakapan berada setelah percakapan aktif.
- Pengiriman pesan memperbarui `updatedAt`, `lastMessage`, dan `lastSender` pada room.
- Bubble private chat diperbaiki ukurannya; nama tampil, nametag, dan border tetap menggunakan komponen profil yang ada.
- Reply story menyimpan `story.id`, `story.owner`, `story.preview`, `story.thumb`, dan `story.type`; kutipan story dirender di dalam bubble.
- Node null pada inbox disaring sebelum render.

## Catatan
Thumbnail hanya muncul jika sumber story memiliki URL gambar yang dapat diakses. Story lama dengan format media berbeda dapat menampilkan kutipan teks saja. Firestore rules yang ada harus mengizinkan `lastMessage` dan `lastSender` pada update room. Belum diuji pada Firebase/Android.