# Pengaturan Level Founder & Owner

Di Panel Founder / Moderasi → Anggota, Founder dan role `owner` dapat memilih **Atur level**, termasuk akun sendiri. Level 1–99999 dapat disimpan sebagai `users/{uid}.levelOverride`. Font dan dua warna disimpan pada `levelStyle`. Efek gradasi hanya tampil untuk level >= 1000. Angka level ditampilkan di profil dan leaderboard. Level tidak mengubah jumlah pesan yang tercatat.

## Deploy
Publish `firestore.rules` dari ZIP ini ke Firebase Console. Aturan membatasi perubahan `levelOverride`/`levelStyle` hanya pada Founder atau akun yang saat ini ber-role `owner`, serta menolak perubahan level oleh member biasa. Jangan menggunakan aturan Firestore lama. Untuk menguji, coba mengubah level lewat akun member biasa dan pastikan ditolak.

## Catatan keamanan
Aturan ini masih mewarisi model autentikasi dan role dari project awal. Ini bukan audit keamanan keseluruhan, dan perubahan role atau klaim founder lama tetap perlu diperkuat di backend. Level manual ditampilkan sebagai override, sedangkan statistik pesan tetap asli.