# Genre anime (V17)

Chip genre di halaman Anime memakai daftar tetap MyAnimeList (`FALLBACK_GENRES` di `lib/jikan.mjs`, tiap genre punya id di `GENRE_IDS`).

Cara kerja: saat chip dipilih, klien memanggil `/api/anime?r=genre&g=Fantasy&page=1`. Server mengambil daftar anime genre itu dari Jikan (satu permintaan, urut populer, 24 judul), lalu mencocokkan tiap judul ke sumber streaming (`matchSource`, 6 pencarian paralel). Yang dikembalikan hanya anime yang ketemu di sumber, jadi semua kartu bisa langsung dibuka dan ditonton. Hasil dicache 1 jam di server.

Beda dengan cara lama: tidak ada lagi pemeriksaan genre satu per satu (1,1 detik per judul) dan tidak ada kartu yang disembunyikan menunggu verifikasi.

Catatan: satu halaman Jikan (24 judul) bisa menghasilkan lebih sedikit kartu kalau sebagian judul tidak ada di sumber. Tombol "Berikutnya" memuat halaman Jikan berikutnya.

Berkas: `lib/anime.js` (UI), `lib/jikan.mjs` (`GENRE_IDS`, `matchSource`), `app/api/anime/route.js` (route `genre`), tes `tests/anime-genre.test.mjs`.