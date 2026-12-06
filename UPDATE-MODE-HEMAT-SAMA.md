# Update: mode hemat disamakan dengan mode berat

Mode hemat (`body.lite`) sekarang hanya mematikan:
1. blur dan refraksi kaca (semua `backdrop-filter`) dan efek kaca (permukaan transparan jadi solid),
2. glow nama (`.display-tag .tag-text` dan bintang pada nametag role).

Dihapus dari mode hemat (jadi sama seperti mode berat): pemangkasan bayangan (`.lq`, `.ib`, `.btn`, `.day`, `.bub`, `.pic`), mask daftar chat, pengganti glow border avatar (`liteFrame`, `liteChessGlow`), jeda animasi saat scroll, `transition:none` pada pesan, batas riwayat 40 pesan (kini `historyLimit` penuh), `fr-gem.pulse` dimatikan, dan tampilan Halaman Info versi polos.
Profil: pil dan lencana yang tadinya memakai blur diberi warna latar sedikit lebih pekat di mode hemat (`profile-page.css`, `showcase.css`) supaya tetap terbaca tanpa blur.

File: `app/globals.css`, `lib/chat.js`, `info-page/info.css`, `fragments/fragments.css`, `profile-page/profile-page.css`, `profile-showcase/showcase.css`.
Catatan: mode hemat tetap menyala otomatis di HP RAM <= 4 GB / CPU <= 4 core / Hemat Data; bisa dimatikan di Pengaturan > Tampilan.