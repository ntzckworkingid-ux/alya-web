# Update V28: leaderboard Level di Stream

Tombol trofi di tab Stream sekarang punya dua pilihan di atas: **Waktu nonton** (seperti sebelumnya) dan **Level**.

## Pilihan Level
- Kartu **Level kamu**: level besar bergradasi, tingkat (Pemula, Aktif, Veteran, Elite, Legenda), peringkat, bar progres, dan sisa pesan menuju level berikutnya. Banner profilmu jadi latar kartu.
- **Podium** top 3 dengan level di bawah nama.
- **Daftar peringkat** (50 teratas): avatar + border, nametag, @username, badge role, level besar, bar progres berwarna sesuai tingkat, dan banner profil sebagai latar.
- Urutan: level tertinggi, lalu total pesan. Akun yang belum aktif (level 1 dan 0 pesan) tidak ikut. Level khusus Founder/Owner tampil "Level khusus" tanpa progres.
- Tingkat warna: Lv 1-9 Pemula, 10-29 Aktif, 30-99 Veteran, 100-999 Elite, 1000+ Legenda.
- Rumus level sama dengan chat: `level = akar(total pesan / levelDiv) + 1` (`levelDiv` di `lib/setting.js`).
- Pilihan periode (Hari ini, Minggu, Bulan, Semua) disembunyikan di mode Level karena level tidak per periode.

## Deploy
Tidak ada koleksi atau rules baru: data level dari `users` dan `stats` yang sudah dibaca chat. Tidak perlu publish `firestore.txt`. Deploy ulang (cache `alya-anime-v23-level`).

## Berkas
Baru: `lib/level-board.mjs`, `anime-ui/level-board.css`, `tests/level-board.test.mjs`.
Diubah: `lib/anime-social.js`, `lib/chat.js`, `app/layout.js`, `public/sw.js`.
Leaderboard Dracin ikut memakai pilihan yang sama karena memakai kode sosial yang sama.