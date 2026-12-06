# Update V52: beranda Stream bergaya referensi
- Kepala: foto, sapaan (Pagi/Siang/Sore/Malam), nama, tombol Anggota, Pesan, Info (titik merah bila ada yang baru), Cari.
- Carousel geser dengan titik: slide 1 kartu Top Penonton (Today / Month / All Time, podium + deretan peringkat), slide 2 banner event Gacha.
- Banner Fragment dan kartu Misi Harian dihapus dari Stream (berkas missions/ tetap ada, tidak dipasang).
- Chat Global: pesan terbaru, ketuk untuk membuka.
- Lanjutkan Nonton: kartu lebar, jenis, sisa waktu, progres; "Lihat History" membuka riwayat penuh.
- Episode Terbaru: 3 kolom, skor, lencana "Sudah Update!", nomor episode dan waktu rilis (dibaca defensif dari API).
- Banner "Anime pilihan" dan rail "Anime Update" di beranda diganti bagian di atas. Kolom cari diganti tombol cari di kepala.
- Perbaikan kecil: tulisan "null" di bar genre.
Berkas: stream-home/ (baru), lib/anime.js, lib/anime-social.js, lib/anime-icons.js, lib/chat.js, app/layout.js, public/sw.js (cache v40), tests/stream-home.test.mjs.

## V52b: carousel diperluas
Urutan slide: Top Penonton, Top Level, Top Tajir, sampai 4 slide Anime/Donghua Update (selang-seling, tombol Tonton), lalu banner event. Judul tiap kartu peringkat membuka leaderboard penuh di tab yang sesuai.

## V52c: tampilan slide dipercantik
- Slide Anime/Donghua Update: latar poster diburamkan, poster tajam miring di kanan, teks dan tombol Tonton di kiri.
- Leaderboard (Penonton, Level, Tajir): warna tiap jenis, podium bertingkat dengan mahkota, nama dan nilai di bawah avatar. Deretan di bawah podium mulai #4, posisimu ditaruh paling depan bila di luar tiga besar.
