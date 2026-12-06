# Update Musik: tampilan ala Apple Music

- `music/music.css` ditulis ulang, `music/music.js` bagian tampilan ditulis ulang. Logika putar, antrean, favorit (Firestore), lirik, Media Session, drag mini player, dan section profil tidak berubah.
- Tema tetap sama: semua warna dari variabel tema aplikasi, jalan di Bawaan, Putih polos, dan Hitam polos.
- Tidak ada animasi baru (aturan V22 tetap berlaku). Indikator lagu diputar memakai ikon bar statis.
- Class `pl` dihindari karena bentrok dengan `.pl` (pemutar video) di `globals.css`; baris lagu aktif memakai `mu-pl`.
- Tidak perlu publish ulang `firestore.txt`, tidak ada perubahan API.