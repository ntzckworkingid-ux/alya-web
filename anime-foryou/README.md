# anime-foryou (Rekomendasi untukmu di beranda Anime)
Titik sambung ke app:
- lib/anime.js   : import createForYou, section dipasang setelah bagian pertama beranda (sebelum Trending)
- app/layout.js  : import "../anime-foryou/foryou.css"
- tests/foryou.test.mjs : tes fungsi murni (tasteGenres, interleave, bestSeed)

Cara kerja (data nyata, tanpa Firestore baru):
- Bahan: anime yang dilanjutkan nonton (bobot 2) + favorit (bobot 1), maks 6 judul.
- Genre tiap judul dari Jikan (di-cache di localStorage `alya-foryou-genres`, jadi muat berikutnya cepat).
- 2 genre teratas -> route `genre` -> kandidat digilir, yang sudah ditonton/disimpan dibuang, tampil 5.
- Baris "Mirip ..." hanya muncul kalau genre tumpang tindih >= 2 dengan anime milikmu.
- Belum ada tontonan/favorit -> tampil pesan kosong; gagal muat -> tombol "Coba lagi".