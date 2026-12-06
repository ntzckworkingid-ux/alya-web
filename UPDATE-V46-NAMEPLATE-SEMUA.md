# Update V46: Nameplate tampil di semua leaderboard dan komunitas (bukan di chat)

Nameplate yang dipasang member sekarang tampil di belakang nama di:
- **Leaderboard**: Waktu nonton, Level, dan Tajir (anime dan dracin), plus nama di podium top 3. Leaderboard chat (podium) ikut.
- **Komentar** anime/dracin, **daftar Anggota** (drawer dan Komunitas), **penonton story**, dan **timeline** (postingan + komentar).
- **Tidak tampil di chat** (pesan, balasan, reaksi, chat privat, suara).

Teks info di Edit profil dan Panel Founder disesuaikan.

## Deploy
Tidak ada perubahan rules. Deploy ulang (cache service worker `alya-anime-v36-nameplate-semua`).

Berkas: `lib/chat.js`, `lib/anime-social.js`, `app/profile-clean.css`, `public/sw.js`.

## Perbaikan kontras (nameplate terang)
Nameplate putih/terang tidak lagi menutupi angka di kanan: plate memudar sebelum area angka, plate sedikit digelapkan, dan waktu nonton / Level / Fragment diberi latar gelap transparan. Nama dan podium diberi bayangan teks. Berkas: `app/profile-clean.css`.
