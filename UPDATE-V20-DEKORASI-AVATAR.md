# V20: dekorasi avatar animasi + perbaikan efek profil

## Dekorasi avatar (Pengaturan profil > Border avatar)
- **Hand Sign** (`deco-hand`, 88 frame) dan **Red Collar** (`deco-collar`, 40 frame): dari APNG yang dikirim, diubah ke WebP animasi transparan (`public/frames/deco-*.webp`, loop terus) + gambar diam (`deco-*.png`).
- Skala 1,2x ukuran avatar, sama seperti dekorasi Discord, jadi pas membungkus avatar di profil, chat, dan daftar (hanya avatar ukuran 38px ke atas).
- Mode hemat / kurangi gerak: tampil frame pertama saja (`still`). `withFrame()` di `lib/chat.js` mendukung properti `still` di tiap border.
- Berkas: `frames/deco-hand-setting.js`, `frames/deco-collar-setting.js`, `frames/index.js`. Tidak ada perubahan aturan Firestore (field `frame` sudah ada).
- Ukuran: hand sekitar 1,2 MB, collar sekitar 0,6 MB (di-cache browser setelah dimuat pertama).

## Perbaikan efek profil (V19)
- Aurora Glow: kilau putih yang membuat latar gelap keruh dihapus; gumpalan lebih pekat dan berwarna, ditambah selubung gradien yang berganti warna.
- Comet Shower: warna ekor lebih jenuh dan lebih tebal supaya terlihat di tema terang, jumlah sedikit ditambah.
- RGB Aura: cincin tepi sedikit lebih tebal.