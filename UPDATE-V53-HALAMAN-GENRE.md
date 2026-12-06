# Update V53: kartu genre 5 poster langsung di beranda Stream
- Bagian "Jelajahi genre" di beranda Stream (setelah Episode Terbaru): kartu tiap genre berwarna dengan lima poster miring bertumpuk. Tampil 6 dulu, "Lihat semua genre" membuka semuanya di tempat. Ketuk kartu = daftar anime genre itu.
- Tombol Genre di bawah tab tetap membuka layar penuh Jelajahi dengan kartu yang sama.
- Poster: tiap kartu mengambil 5 poster dari route `genre` (sumber yang sama dengan daftar anime per genre) saat hampir terlihat, 2 genre sekaligus; cadangan route `genrecovers` (Jikan). Disimpan 24 jam di localStorage `alya-genre-covers2`. Ukuran poster ikut lebar kartu (1 atau 2 kolom).
- Berkas: anime-genres/, lib/anime.js, app/api/anime/route.js, app/layout.js, public/sw.js (v41), tests/genres.test.mjs.
