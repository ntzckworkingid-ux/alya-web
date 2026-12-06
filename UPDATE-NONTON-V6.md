# Update V6: halaman anime dan nonton model baru

Tampilan anime dirombak mengikuti referensi (detail anime, pemutar, komentar), tetap memakai tema Alya Community: warna pastel, mode terang/gelap, avatar, border, nametag, role, dan level yang sama dengan chat.

## Wajib sebelum dicoba

1. Salin seluruh isi `firestore.txt` ke Firebase Console, Firestore Database, Rules, lalu Publish. Ada empat aturan baru: `animeEps` (like, penonton, komentar), `users/{uid}/animeProgress`, dan `watchStats`. Tanpa ini komentar dan leaderboard menampilkan pesan "belum aktif", pemutar dan favorit tetap jalan.
2. Deploy ulang sebagai proyek Next.js seperti biasa. Versi cache service worker sudah dinaikkan (`alya-anime-v6-watch`).
3. Tidak ada index Firestore yang perlu dibuat. Semua query memakai satu field.

## Yang baru

**Halaman detail anime**
- Latar buram dari poster, judul, chip status/tipe/tahun, serta skor dan studio dari Jikan bila judulnya cocok.
- Tombol utama berubah jadi "Lanjut Eps N" (dengan sisa waktu `22:22 / 23:49`) setelah kamu pernah menonton, "Mulai Eps N" bila belum.
- Daftar episode dua kolom: jumlah penonton, usia episode, dan garis progres tontonanmu. Tombol urutan terlama/terbaru.
- Sinopsis bisa dibuka-tutup.

**Halaman nonton**
- Pemutar tetap di atas, bagian bawah bisa digulir.
- Video langsung dan HLS punya kontrol sendiri: putar/jeda, mundur/maju 10 detik, episode sebelumnya/berikutnya, bilah seek, kecepatan (0.75x sampai 2x), layar penuh (mengunci landscape bila didukung), dan tombol kualitas. Server iframe memakai kontrol bawaan server itu.
- Panel Kualitas Video: saklar otomatis (memilih sesuai `navigator.connection.downlink`) atau pilih manual; pilihan manual diingat. Panel Unduh menampilkan semua file langsung beserta ukuran bila API menyediakannya.
- Like/dislike episode, jumlah penonton, deretan nomor episode, "Lihat semua".
- Posisi terakhir tersimpan per akun dan dilanjutkan otomatis. Beranda anime punya baris "Lanjut nonton".
- Episode berikutnya diputar otomatis setelah selesai (untuk video langsung/HLS).

**Komentar**
- Setiap komentar menampilkan foto profil dengan border animasi, nama tampil dengan nametag, @username, ribbon role, dan level. Banner profil jadi latar kartu, seperti di leaderboard chat.
- Balasan berutas, like, hapus komentar sendiri (founder dan staf dengan izin "Hapus pesan siapa saja" bisa menghapus komentar siapa pun), urutan Populer atau Terbaru, mention `@nama` dan `@username` ikut diwarnai. Maksimal 300 karakter.
- Realtime lewat `onSnapshot`, 200 komentar terbaru per episode.

**Leaderboard nonton** (tombol Leaderboard di halaman Anime)
- Hari ini, minggu, bulan, semua, berdasarkan lama waktu nonton. Podium, daftar sampai 50 peringkat, dan peringkatmu sendiri.
- Aturan Firestore membatasi tiap penulisan maksimal 120 detik dan tidak boleh lebih cepat dari waktu nyata, jadi angka tidak bisa dikarang lewat console.

## Batasan yang perlu kamu tahu

- **Belum diuji di browser maupun Firebase asli.** Lingkungan pengembangan tidak punya jaringan, jadi `npm install`, `npm test` untuk tes DOM, `next build`, dan Rules belum dijalankan. Yang sudah dijalankan: pemeriksaan sintaks semua file dan 12 tes fungsi murni (`tests/anime-watch.test.mjs`, `jikan`, `poster`). Jalankan `npm test` dan `npm run build` sendiri sebelum deploy, lalu coba Rules di Firebase Rules Playground bila ada yang ditolak.
- **Nama kolom episode dari API Koma belum terverifikasi.** Usia episode dibaca dari salah satu kolom `date`, `created_at`, `updated_at`, `release_date`, dan sejenisnya; ukuran file dari `key_file_size`. Kalau kolomnya tidak ada, bagian itu disembunyikan, tidak diisi angka palsu.
- **Waktu nonton server iframe tidak bisa diukur.** Untuk iframe, waktu dihitung selama halaman nonton terbuka dan tab terlihat. Untuk video langsung/HLS, hanya saat benar-benar diputar.
- Jumlah penonton = jumlah akun Alya yang memutar episode itu lebih dari 30 detik, bukan angka dari situs sumber.
- Tidak dibuat karena tidak ada datanya atau di luar permintaan: Nobar, Lapor, tombol GIF/stiker di komentar, "Series terkait", jadwal tayang, dan Tes kecepatan server.

## File

Baru: `lib/anime-watch.mjs`, `lib/anime-social.js`, `lib/anime-icons.js`, `tests/anime-watch.test.mjs`.
Diubah: `lib/anime.js` (detail, pemutar, katalog), `lib/chat.js` (menyambungkan modul sosial), `lib/jikan.mjs` (skor, studio), `app/globals.css` (blok `aw-`), `firestore.txt`, `public/sw.js`, `tests/jikan.test.mjs`.