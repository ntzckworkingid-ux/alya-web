# Update: tab Film dihapus, banner besar untuk Anime, Drakor, dan Dracin

## Film (IDLIX) dihapus
Sumber IDLIX membalas 403 dari server Vercel, jadi tab Film dihapus total: `idlix/`, `lib/idlix.mjs`, `app/api/idlix/`, tes IDLIX, rute `r=idlix*`, dan sumber IDLIX di beranda serta pencarian gabungan. Teks "film" di kolom cari dan pintasan menu diganti. ID lama `ixm-`/`ixs-` yang masih ada di favorit tidak akan terbuka lagi.

## Banner besar (`stream-hero/`)
- Poster larut ke latar halaman (mask), bukan lapisan gelap. Teks memakai warna tema, jadi ikut mode terang/gelap.
- Penanda halaman berupa garis progres ala Status; berputar sendiri (6,5 detik), berhenti saat ditahan/hover/fokus, ketuk sisi kiri/kanan gambar atau geser untuk pindah. Gerak dikurangi -> tidak berputar sendiri.
- Anime (beranda Pilihan): 5 judul dari bagian utama. Skor, genre, jumlah episode, dan sinopsis menyusul dari Jikan tanpa menahan banner.
- Drakor (beranda): skor, genre, tahun, dan status langsung dari sumber.
- Dracin (beranda katalog): cover, sinopsis, jumlah episode, dan jumlah tayang. Di bawahnya rail "Paling banyak ditonton" bernomor 1-10, hanya muncul bila sumber mengirim jumlah tayang. Hilang saat mencari atau memakai filter.
- Cache service worker: `alya-anime-v15-stream`. Tes: `tests/stream-hero.test.mjs` (DOM tiruan).

Belum dilihat di browser sungguhan (lingkungan pengembangan tanpa browser): cek tinggi banner dan keterbacaan judul di beberapa poster.

## Beranda Stream dan label (stream-home.css)
- Kepala ringkas: judul "Stream" tidak diulang tiga kali dan teks pengantar dihapus (kecuali di pemilih rekomendasi). Leaderboard jadi tombol ikon di samping kolom cari; kolom cari rata, tanpa tombol "Cari" ungu.
- Judul bagian: "Hot" tanpa api merah, jadi "Lagi ramai". "Lihat semua" jadi tautan bergaris bawah, bukan pil.
- Label status kartu: titik + kata di bawah poster (sama dengan daftar baris), bukan pil gelap di atas gambar. Teks: Ongoing, Tamat, Baru, dan jenis (Movie, OVA, ...). Di rail sempit hanya label pertama yang tampil.
- Poster kartu radius 12px, judul kartu Fredoka 14,5px. Cache service worker: `alya-anime-v16-stream`.