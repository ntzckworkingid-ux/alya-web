# Perubahan Komunitas & daftar anggota
- Komunitas: tiap baris bergaya leaderboard (avatar, nama jelas, role + level), tombol Pesan rata kanan selebar sama.
- Daftar anggota di Beranda: nama jelas + role + level, tanpa username.
- Username hanya tampil di profil, timeline, dan daftar mention (@) saat mengetik.
- Badge role seragam (tinggi 22px, lebar minimal sama, teks di tengah).
Berkas diubah: lib/chat.js, app/globals.css

## Update: chat pribadi & profil
- Header chat pribadi bisa diklik (seperti WhatsApp) untuk membuka profil lawan bicara.
- Profil baru: banner lebih tinggi, avatar besar, role + level + status online, tombol Kirim pesan / Salin username (atau Edit profil), kartu Tentang, dan kartu Peringkat / Total pesan / Level / Bergabung.
- Jika profil dibuka dari chat pribadi, tombol Kirim pesan disembunyikan.
Berkas diubah: lib/chat.js, app/globals.css