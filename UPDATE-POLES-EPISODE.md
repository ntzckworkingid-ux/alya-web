# Update: poles tampilan, loading screen baru, dan perbaikan episode kosong

## Episode kosong (donghua dan stream lain)
Penyebab yang ditemukan di `app/api/anime/route.js`:
- Jumlah episode bertipe teks (`"12"`, `"12/24"`) dan hanya `latest_episode` tidak terbaca. Sekarang terbaca (jadi 1..n).
- Samehadaku: daftar episode dicari di kolom mana pun yang berisi `episodeId`; nomor episode dirapikan.
- Di aplikasi: daftar episode yang gagal dimuat tidak lagi menggagalkan halaman detail. Bila kosong, sumber cadangan dicari otomatis; ada kartu "Episode belum tersedia" dengan tombol "Cari di sumber lain" dan "Muat ulang".

## Tampilan
- Loading screen aplikasi (#boot): cincin gradasi berputar, cahaya lembut, bilah progres, pesan "koneksi lambat" yang muncul sendiri setelah 7 detik.
- Kerangka memuat (skeleton) berkilau untuk detail anime, daftar katalog, dan jadwal, menggantikan teks "Memuat…".
- Layar memuat pemutar: poster buram sebagai latar, cincin berputar, teks bertahap.
- Poles: animasi masuk halaman detail, kartu poster naik saat hover, tekan episode, fokus keyboard. Semua mati saat "kurangi gerak".
- File: `anime-ui/stream-polish.css` (baru, diimpor di `app/layout.js`), `components/Chat.js`, `lib/anime.js`. Cache service worker: `alya-anime-v17-polish`.

## Tes
`tests/episode-fallback.test.mjs` (baru, 5 tes). Seluruh tes lain tetap lolos; `tests/anime.test.mjs` butuh `jsdom` (jalankan `npm install` dulu).

## Belum diuji
Bentuk respons upstream (kyzzz, Samehadaku) tidak bisa diakses dari lingkungan ini (tanpa jaringan), jadi perbaikan membaca respons secara longgar dan dites dengan data tiruan. Tampilan belum dilihat di browser sungguhan. Kalau masih ada judul yang kosong, buka `/api/anime?r=detail&id=<id>` dan kirim responsnya supaya pembacaan bisa dipastikan.