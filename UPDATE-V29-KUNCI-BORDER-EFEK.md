# Update V29: Border & efek profil terkunci, item GIF founder, crop foto profil

## Yang baru
- **Member: semua border dan efek profil terkunci.** Di Pengaturan -> Border avatar / Efek profil, item yang belum dibeli tampil abu-abu dengan gembok + harga. Ketuk untuk pratinjau, lalu tombol **Beli** muncul langsung di bawah pilihan. Tombol **Simpan** nonaktif sampai item dimiliki. Ada juga tombol **Beli border & efek** di profil sendiri dan di Shop.
- **Founder: semua terbuka** tanpa beli (Pengaturan, Profil Stream, Shop).
- **Panel Founder -> tab Item**: tambah **border GIF/PNG/WebP** (slider ukuran 0.8x-3x, ada pratinjau pada avatar) dan **efek profil GIF/WebP** (overlay 450x880). Bisa isi versi diam (untuk mode "kurangi gerak"). Item yang sudah ada bisa diubah ukurannya atau dihapus. Harga diatur di tab Shop (bawaan border 300, efek 500).
- **Crop foto profil**: setelah memilih foto muncul pemotong (geser + zoom, lingkaran = area avatar), hasil 512x512. GIF boleh dipotong (jadi gambar diam) atau pakai GIF asli.

## Deploy
1. Publish `firestore.txt` ke Firestore Rules (WAJIB, kalau tidak member masih bisa lewat console dan item kustom ditolak).
2. Deploy ulang (cache service worker `alya-anime-v24-lock`).
3. Founder: Panel Founder -> Item -> tambah barang -> Shop -> atur harga.

## Catatan
- Rules baru: `lockOk()` (member hanya boleh memasang `frame` / `profileEffect` yang ada di `users/{uid}/inventory`), koleksi `customItems`, dan founder lolos di `streamProfiles`.
- Border/efek yang SUDAH terpasang di akun member sebelum update tetap tampil dan tidak ditolak saat simpan bio/nama (nilai tidak berubah). Begitu diganti, harus beli.
- File item kustom diunggah ke Supabase (maks 10 MB). Tanpa hosting hanya file di bawah 280 KB.
- Tes: `node --test tests/fragments.test.mjs` (20 lulus). UI belum diuji di browser dengan Firebase sungguhan.