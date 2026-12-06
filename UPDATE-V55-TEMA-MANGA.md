# Update V55: halaman depan bertema manga/anime (bukan lagi gradien + kilau)

Berkas: `login-preview/login-preview.js`, `login-preview/login-preview.css` (ditulis ulang), `app/layout.js` (font Anton dan Bangers masuk daftar font inti).

## Dihapus
- Semua logo bintang 4 sisi (komponen `Star`), orb gradien, dan latar gradien ungu-pink.
- Ikon bintang di kartu "Event dan misi" diganti bendera.

## Tampilan baru
- Garis tinta tebal + bayangan keras (offset, tanpa blur) di panel, tombol, kartu, dan jendela aplikasi; tombol bisa "ditekan".
- Hero: warna datar dengan garis fokus manga yang memancar dari judul dan screentone titik-titik; kata "tempat..." disorot kuning; deskripsi di kotak narasi putih.
- Pita genre berjalan (Anime / Donghua / Drakor / Dracin / Komik / Musik / Voice / Nobar) di bawah header, stiker SFX "NOBAR!", "GAS!", "1080P" di sisi hero (layar >= 1100px), kartu melayang bergaya stiker berpinggir putih.
- Tiap bagian fitur jadi "episode": label EP.01 / CHAT, EP.02 / STREAM, dst. (penomoran otomatis lewat CSS counter), judul font Anton dengan bayangan kuning, panel sedikit miring.
- Ajakan daftar jadi "Episode berikutnya".
- Jawaban di pratinjau chat dibuat sesuai karakter: Alya ketus ("Hmph, akhirnya datang juga..."), Sasuke singkat ("Hn. Nobar malam ini?").
- Latar halaman punya screentone halus. Font judul: Anton, SFX: Bangers (cadangan Impact).

## Warna per tema
Token `--lp-*` di blok paling atas CSS: `--lp-a` (utama), `--lp-b`, `--lp-c` (aksen kuning), `--lp-bd` (garis), `--lp-sh` (bayangan keras), `--lp-tk` (tinta teks). Ada nilai untuk Bawaan terang (pink), Bawaan gelap (indigo + bayangan pink), Putih polos (hijau), Hitam polos (hijau gelap).

Animasi scroll dan kursor dari V54 tetap jalan; parallax kini pada stiker SFX.

---
## Catatan penggabungan (wayu198)
Gabungan zip `alya-website_3-1` (V54 Game/Donasi/Suara/@gmail.com/optimasi) dengan `wayu197` (V54 animasi scroll + V55 tema manga). Halaman depan memakai versi manga + kursor; optimasi V54 dipertahankan (tanpa backdrop-filter pada overlay, halaman membeku saat form terbuka, gambar bawah layar lazy-load, hint `.lp-fhint` untuk email Gmail, font ekstra ditunda). `layout.js`: Anton dan Bangers masuk font inti, `games.css` dan `donation.css` tetap diimpor.

## Perbaikan Nobar Voice (wayu198)
- **Tidak patah-patah lagi**: panggung tidak lagi digambar ulang tiap detak/ganti status koneksi (sebelumnya elemen video dicabut lalu dipasang lagi, jadi kedip, memuat ulang, dan bisa mengirim "pause" ke semua orang). Kerangka dibuat sekali, tiap bagian diganti hanya bila isinya berubah.
- Sinkron lebih halus: selisih kecil dikejar lewat kecepatan putar (0,94x/1,06x), seek hanya bila selisih > 4 detik.
- HLS: buffer lebih lega, resolusi menyesuaikan ukuran pemutar, otomatis pulih dari galat jaringan/media. Indikator "Memuat…" muncul bila macet > 0,7 detik.
- Berbagi layar: bitrate dibatasi per penonton (mesh WebRTC) dan audio layar tidak lagi menimpa suara mic.
- **Tampilan baru** (`voice/voice.css`, `voice/voice.js`): kartu anggota dengan status koneksi berwarna, cincin + equalizer saat bicara, kisi ringkas saat nobar, bar kontrol kapsul, header dengan jumlah online.
