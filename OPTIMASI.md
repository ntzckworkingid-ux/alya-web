# Optimasi HP kentang

- Mode hemat (`body.lite`): otomatis aktif di HP RAM <= 4 GB / CPU <= 4 core / Hemat Data. Bisa diubah di Pengaturan, Tampilan, "Mode hemat". Paksa lewat console: `localStorage.lite="1"` (atau "0") lalu muat ulang.
- Mode hemat tampil SAMA dengan mode berat (animasi, bayangan, border avatar, profil, banner, bubble efek, nametag, GIF, mask daftar chat, riwayat chat penuh). Yang dimatikan hanya: blur/kaca (semua backdrop-filter dan refraksi SVG, permukaan transparan jadi solid) dan glow nama (nametag/nickname).
- Gambar: border avatar 1536px -> 448px, nametag dan ikon PWA diperkecil (total ~2.6 MB -> ~0.9 MB, memori decode turun ~90%).
- Font: hanya Fredoka + Nunito yang menahan render; 42 font hiasan dimuat belakangan setelah halaman tampil.
- Chat: elemen pesan dipakai ulang antar render (tidak dibangun ulang tiap ada pesan baru); gambar avatar/border didecode async.