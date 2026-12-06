# Update V36: Nameplate di Shop

- **Shop (Profil Stream) dan Panel Founder -> Shop**: Nameplate buatan founder sekarang menjadi barang Shop (filter baru **Nameplate**). Harga bawaan 200 Fragment; founder bisa ubah, isi `0` (gratis) atau `x` (tidak dijual) di Panel Founder -> Shop.
- **Edit profil -> Nameplate**: nameplate bergembok tampil dengan harga. Ketuk untuk beli (sekali), otomatis terpasang. Nameplate bawaan "Mata Ungu" tetap gratis. Founder: semua terbuka.
- Nameplate yang sudah terpasang di akun member sebelum update tetap tampil dan tidak ditolak.
- Nameplate tampil di belakang nama di daftar Komunitas (Anggota), Leaderboard, dan chat, setelah member memasangnya.

## Deploy
1. **Publish ulang `firestore.rules` / `firestore.txt`** (wajib): `lockPlate()` + `plate` di inventory.
2. Deploy ulang (cache service worker `alya-anime-v27-nameplate-shop`).
3. Upload nameplate founder butuh `SUPABASE_SERVICE_ROLE_KEY` di Vercel (lihat SUPABASE-SETUP.md).

Berkas: `fragments/model.mjs`, `fragments/fragments.js`, `fragments/fragments.css`, `lib/chat.js`, `app/profile-clean.css`, `firestore.rules`, `firestore.txt`, `tests/fragments.test.mjs`, `public/sw.js`.
