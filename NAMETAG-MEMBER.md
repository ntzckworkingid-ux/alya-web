# Nametag khusus Member

- Cinnamoroll Floral: tersedia langsung untuk role `member`.
- Cloud Gold: terbuka mulai level 5 (96 pesan bila `levelDiv=6`).
- Sakura Lavender: terbuka mulai level 10 (486 pesan bila `levelDiv=6`).
- Role selain member tidak dibatasi oleh level pada pilihan nametag.
- Desain lain yang tidak memenuhi syarat ditampilkan sebagai Cinnamoroll Floral untuk member.
- Pengaturan teks, gradient, glow, dan offset tetap aktif.
- Gambar sumber dikonversi menjadi PNG transparan dengan penghilangan latar hitam; pinggiran mungkin perlu penyesuaian bila ada artefak dari gambar sumber.

## Penting
Wajib deploy `firestore.rules` baru, karena aturan nametag dan validasi level berubah. Uji dengan akun member level 1, 5, 10 dan akun moderator. Level saat ini berdasarkan statistik pesan yang dapat diperbarui dari klien; untuk hadiah yang benar-benar bernilai, hitungan level harus divalidasi server-side.