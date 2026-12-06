# Update V35: profil orang gaya Discord

- Saat menekan profil orang, tampilannya mengikuti gambar acuan: banner, avatar menimpa banner di kiri, nama dan @username rata kiri, badge role, status online, tombol **Kirim pesan** + tombol Profil Stream, statistik, kartu **Bio**, dan **Bergabung sejak**.
- Ikon di samping username dihapus, hanya di tampilan profil ini. Username tetap bisa diketuk untuk disalin.
- Efek profil, border avatar, nametag, banner, dan showcase tidak diubah.

Berkas: `lib/chat.js` (profileBody), `app/profile-clean.css`, `public/sw.js` (cache). Tidak ada perubahan data. Deploy ulang.

## Revisi
- Profil terbuka setengah layar (bottom sheet dengan pegangan, ketuk latar untuk menutup). Ikon di samping @username dikembalikan.
- Ikon di samping nama tampil dihapus (komunitas, leaderboard, chat global, chat pribadi).
- **Nameplate**: strip gambar di belakang nama pada daftar Komunitas, Leaderboard, dan chat. Banner kini hanya di profil (daftar komunitas, leaderboard, dan leaderboard Stream tidak lagi memakai banner).
  - Bawaan: "Mata Ungu" (`public/nameplates/purple-eye.png`). Member memilih di Edit profil > Nameplate (gratis).
  - Founder: Panel > Item > tab **Nameplate** untuk menambah (gambar lebar ±450x84).
- **WAJIB publish ulang `firestore.rules`**: field `users.nameplate` dan `customItems.kind = 'plate'`.
