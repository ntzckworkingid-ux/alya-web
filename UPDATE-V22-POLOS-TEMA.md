# V22: animasi dimatikan, tema Putih/Hitam polos, profil ringkas

- Animasi: `app/no-motion.css` mematikan semua animasi/transisi, kecuali Beranda (`.is-home`) dan indikator memuat (spinner, skeleton, layar boot). Animasi pindah halaman hanya aktif untuk Beranda. Ripple tombol, kilau pesan, dan animasi tutup sheet dihapus. Carousel hero Stream kini pindah slide lewat timer 6,5 detik.
- Border avatar beranimasi (GIF/WebP) TETAP ADA dan beranimasi, termasuk pilihan efek border (cahaya/napas/berputar/berkilau). Hanya tab bubble "Efek" yang dihapus.
- Tema aplikasi: Pengaturan > Tampilan > Tema aplikasi: Bawaan, Putih polos, Hitam polos (aksen hijau ala WhatsApp, tanpa kaca/pola). File: `app/theme-plain.css`, logika `applyTheme()` di `lib/chat.js`.
- Profil: satu tombol utama (Edit profil / Kirim pesan). Foto diganti lewat ikon di avatar; banner, warna latar lewat Edit profil. Statistik jadi satu baris, username bisa diketuk untuk menyalin. File: `app/profile-clean.css`.

# V23: detail + Series Terkait, beranda Stream, perbaikan donghua
- Detail anime/donghua/drakor: bagian **Series Terkait** di bawah Sinopsis (rel geser: badge Anime/Movie/Donghua/Drakor, judul, skor + jumlah episode). Dicari lewat judul dasar (tanpa season/part/movie) di semua sumber.
- Beranda Stream: **Anime Update**, **Donghua Update**, **Drakor Update** (rel geser, tombol Lihat semua), lalu Rekomendasi, Trending, dan **Semua anime** sebagai kartu vertikal (poster kiri, info kanan) dengan tombol Muat lebih banyak.
- Stream donghua: server lain ikut jadi cadangan walau OK.ru berhasil diurai; error 429/500 satu sumber tidak lagi menghentikan percobaan sumber/permintaan berikutnya; ditambah variasi slug. Tes `donghua-route` disesuaikan.