# Alya Community + Anime Koma

Alya menjadi aplikasi utama. Akun, profil, global chat, status/story, timeline, dan pengaturan tetap memakai sistem Alya. Kode akun, chat, story, Redis, dan leaderboard Koma tidak disertakan ke aplikasi gabungan.

## Menjalankan

Gunakan Node.js 20.9+ (disarankan Node.js 22 atau 24).

```sh
npm ci
npm run dev
```

Untuk produksi:

```sh
npm test
npm run build
npm start
```

Deploy sebagai proyek Next.js, misalnya di Vercel. File API anime berada di `app/api/anime/route.js`; bukan static HTML export.

## Wajib: perbarui aturan Firestore

Salin seluruh isi `firestore.txt` ke Firebase Console → Firestore Database → Rules, lalu Publish di proyek Firebase Alya yang digunakan. Favorit membutuhkan aturan baru `/users/{uid}/animeFavorites/{animeId}`. Tanpa aturan ini, penyimpanan/pembacaan favorit akan ditolak. Aturan hanya mengizinkan pemilik akun mengubah favoritnya; pengguna yang login boleh melihat favorit di profil anggota.

Konfigurasi Firebase dan Supabase masih mengikuti proyek Alya dari ZIP asli di `lib/setting.js`. Pastikan domain deploy terdaftar di Firebase Authentication → Authorized domains. Tidak ada perubahan data atau Rules yang dipublish otomatis ke proyek Firebase.

## Fitur

- Menu Anime pada navigasi dan beranda Alya.
- Katalog, pencarian, anime terbaru/ongoing/tamat, dan jadwal rilis.
- Detail, sinopsis, daftar episode dengan tombol muat lainnya, pemutar video, pilihan server/kualitas, HLS, dan episode berikutnya bila tersedia.
- Favorit tersimpan di Firestore per akun, sehingga tidak hanya tersimpan di browser. Profil menampilkan poster favorit dalam tiga kolom; poster bisa diketuk untuk membuka anime.
- Rekomendasi dari detail anime atau tombol lampiran → Rekomendasi anime di global chat Alya. Ada konfirmasi pengiriman. Kartu yang diterima membuka detail anime terkait, lalu pengguna dapat memilih episode.
- Semua tampilan anime mengikuti variabel tema terang/gelap Alya. Tidak ada tema, login, story, atau global chat Koma yang terpisah.

## Penyedia anime dan batas verifikasi

API anime mempertahankan endpoint penyedia dari kode Koma (`https://xyz-api.animein.net`). Saat pengujian dari lingkungan pengembangan, penyedia mengembalikan halaman blokir Cloudflare. Karena itu katalog dan pemutaran video asli belum terverifikasi dari lingkungan ini. Tidak ada katalog atau keberhasilan playback palsu yang ditampilkan ke pengguna; aplikasi menampilkan kegagalan dan tombol coba lagi.

Jika Anda memiliki endpoint kompatibel yang aktif, atur environment variable server `ANIME_API_BASE_URL` pada host lalu deploy ulang. Endpoint tersebut harus menyediakan struktur dan path API Koma yang sama. Ini bukan URL website anime biasa. Tanpa variabel ini, endpoint asli Koma tetap digunakan.

Pemutar mendukung iframe, video langsung, dan HLS melalui hls.js. Ketersediaan, CORS video HLS, codec, serta izin embed bergantung pada sumber. Tautan buka sumber disediakan jika server tidak bisa diputar di dalam aplikasi. Sumber video HTTPS dinamis membutuhkan kebijakan CSP img/media/frame/connect HTTPS; script halaman tetap dibatasi.

## Verifikasi

Build produksi Next.js berhasil. Lima pengujian alur dengan DOM dan API/Firestore tiruan mencakup:

1. Simpan favorit, lihat dari profil pengguna lain, kirim kartu rekomendasi, dan buka episode terkait.
2. Hapus favorit tanpa mengubah favorit akun lain.
3. Pencarian katalog serta penanganan kegagalan sumber.
4. Penolakan URL gambar dan ID anime yang tidak valid.
5. Validasi API anime dan tidak tersedianya endpoint sosial Koma.

Pengujian tiruan bukan pengujian Firebase Rules di proyek live. Login, sinkronisasi perangkat, Rules yang dipublish, dan streaming asli perlu diperiksa pada deploy dengan akun Alya dan sumber anime yang bisa diakses.

## Pembaruan Jikan: thumbnail dan genre

Katalog, detail anime, profil favorit, dan kartu rekomendasi kini mengambil thumbnail serta label genre melalui `/api/anime?r=jikan&q=JUDUL`. Episode, favorit, dan navigasi tetap memakai ID Koma, bukan ID MyAnimeList.

Judul dicocokkan dengan judul/alias Jikan; nomor musim tidak dibuang. Hasil yang tidak cocok tidak mengganti poster. Gambar yang gagal dimuat kembali ke poster Koma atau placeholder. Favorit/rekomendasi baru menyimpan URL thumbnail Jikan bila metadata sudah selesai dimuat. Favorit lama tetap dapat menampilkan thumbnail terbaru tanpa migrasi database atau perubahan Rules tambahan.

Metadata dimuat ketika kartu mendekati area layar, dengan antrean sekitar satu permintaan per 1,1 detik per sesi, deduplikasi judul, jeda tambahan saat HTTP 429, serta cache respons server. Genre ditampilkan sebagai label pada anime yang berhasil dicocokkan.

Delapan pengujian otomatis lolos, termasuk alur Jikan → favorit → rekomendasi dengan ID Koma yang tetap sama. Build produksi berhasil. Pemeriksaan langsung API Jikan pada sesi ini menerima HTTP 503, sehingga ketersediaan layanan live belum dapat dipastikan; fallback poster Koma tetap aktif.

## Perbaikan thumbnail dari pemeriksaan situs live

Pemeriksaan `https://alya-community.vercel.app` menemukan katalog Koma berhasil dimuat dan memakai kolom `image_poster` / `image_cover`, yang belum dibaca versi sebelumnya. Endpoint Jikan situs mengembalikan HTTP 502. Kombinasi ini menyebabkan poster kosong.

Versi perbaikan membaca kedua kolom itu, mendukung path gambar relatif, memulihkan poster favorit/rekomendasi lama yang kosong lewat detail anime, dan tidak memasukkan slider promosi sebagai anime. Jika gambar langsung ditolak, browser mencoba `/api/anime-image` pada server aplikasi. Proxy hanya menerima path gambar dari dua host sumber yang diizinkan, menolak redirect serta respons HTML, dan membatasi ukuran gambar. Tidak ada jaminan pemuatan jika penyedia juga memblokir server hosting.

Deploy ulang ZIP perbaikan ini sebagai proyek Next.js yang sama di Vercel, lalu muat ulang halaman. Versi cache service worker dinaikkan untuk membuang cache lama. Perubahan ini belum dipublish otomatis ke situs live. Tidak perlu mengubah Firestore Rules dari versi gabungan sebelumnya.