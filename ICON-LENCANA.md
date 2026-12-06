# Ikon lencana username

- Founder: buka Menu > tab Anggota > tombol "Atur ikon" di baris anggota, pilih sampai 4 ikon (Terverifikasi, Mahkota, Maskot, GitHub), lalu simpan.
- Ikon tampil di samping @username di chat global, chat pribadi, timeline, komentar, daftar anggota, komunitas, story, papan peringkat, dan kartu profil.
- Disimpan di field `icons` pada dokumen `users/{uid}`. File gambar ada di `public/icons/badges/` (PNG transparan 128x128).
- Wajib deploy `firestore.txt` terbaru (isi ke Firestore Rules). Hanya founder yang bisa mengubah `icons`; user biasa tidak bisa memberi ikon ke dirinya sendiri.
- Mode gelap: ikon Terverifikasi dan GitHub otomatis dibalik warna supaya tetap terlihat.