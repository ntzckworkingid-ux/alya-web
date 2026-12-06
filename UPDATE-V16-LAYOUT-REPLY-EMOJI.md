# Update V16: layout satu kolom, reply panjang, emoji Apple

- Aplikasi memenuhi layar di HP, tablet, dan laptop (gaya WhatsApp). Di layar lebar isi chat dan beranda dirapikan di tengah (maks sekitar 860px), dialog tampil di tengah.
- Reply panjang: kutipan tidak lagi melebarkan bubble ke kanan. Nama pengirim di baris atas, isi kutipan dipotong maksimal 2 baris (1 baris di bar balasan).
- Emoji gaya Apple: `lib/emoji-apple.js` mengganti emoji di teks dengan gambar Apple pada Android/Windows/Linux. iPhone, iPad, dan Mac memakai emoji bawaan yang sudah Apple. Gambar dimuat dari jsDelivr (paket `emoji-datasource-apple`); ganti `EMOJI_BASE` untuk hosting sendiri. Kolom ketik tetap memakai emoji perangkat.

Belum diuji dengan Firebase dan perangkat asli. Diuji hanya lewat render statis di Chromium (1280, 820, 390 px).
- Revisi: tampilan penuh layar di semua perangkat (tanpa batas 430px); di layar lebar isi dirapikan di tengah.

# V17: tampilan anime

- Beranda anime baru: judul, Lanjut nonton (poster dengan progres), kolom cari, tab berikon (Pilihan, Terbaru, Ongoing, Tamat, Jadwal, Favorit), chip genre, bagian Update/Hot dengan tombol "Lihat semua".
- Genre diperbaiki total, lihat `ANIME-GENRE.md`.
- Pencarian layar penuh: ketuk kolom cari, hasil muncul saat mengetik (jeda 0,2 detik), tanpa menekan Cari. Ada riwayat pencarian terakhir. Tombol Esc / panah kembali menutupnya.
- Episode hanya nomor (label seperti "E7" atau "Episode 9" diubah jadi angka). Halaman detail: judul "Episode" + kolom cari nomor episode (memuat halaman berikutnya otomatis bila nomor belum termuat). Halaman nonton: "Daftar Episode" berupa nomor, terbaru di kiri, dengan kolom cari.
- Halaman nonton: tombol suka/tidak suka, kualitas ("1080p"), unduh (ikon), dan "Episode berikutnya" (tombol ungu). Judul "Episode Episode 9" diperbaiki.
- Responsif: HP, tablet, laptop, desktop (grid menyesuaikan, di layar lebar halaman nonton memakai lebar penuh sampai 960px).
- Kartu katalog tidak lagi antre ke Jikan hanya untuk label genre (mode ringan), jadi lebih cepat.
- Tes `anime.test.mjs` dan `anime-genre.test.mjs` disesuaikan; jalankan `npm install` dulu (butuh jsdom dan hls.js).