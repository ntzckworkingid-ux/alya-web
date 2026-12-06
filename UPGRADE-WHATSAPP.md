# Upgrade Inbox ala WhatsApp

- Tekan lama (sekitar 0,5 detik) pada percakapan untuk memilih, kemudian tekan Arsipkan. Pada desktop gunakan klik kanan. Di halaman Diarsipkan, tekan lama lagi untuk mengeluarkan dari arsip.
- Founder: buka Panel Founder > Komunitas untuk mengganti foto profil grup, menghapus foto, dan memilih border (mint, emerald, gold, violet, ocean, tanpa border). Simpan untuk menerapkan ke semua anggota melalui dokumen config/community di Firestore.
- Foto grup diunggah melalui mekanisme gambar yang sudah ada pada aplikasi. Pastikan konfigurasi storage dan kebijakan akses sesuai.
- Jumlah belum dibaca dihitung dari pesan Firebase setelah waktu terakhir dibuka; arsip dan penanda baca tersimpan lokal per akun/perangkat, belum sinkron lintas perangkat.
- Timeline tetap kosong. Tidak ada penambahan sistem DM, multi-grup, atau panggilan sungguhan dalam upgrade ini.
- Emoji memakai emoji Unicode/native perangkat; tampilan persis emoji WhatsApp tidak dijamin pada semua Android/browser.
- Pemeriksaan sintaks JS berhasil; uji integrasi Android/Firebase belum dilakukan.