# Update Musik V2: responsif + playlist

- Perbaikan tampilan Musik yang terpotong di HP (lihat bagian V2 di `music/README.md`).
- Layout responsif HP / tablet / laptop / PC, sidebar pustaka di layar >= 960px.
- Fitur playlist ala Apple Music, menu lagu, antrean (putar berikutnya/terakhir), pencarian Album/Artis/Playlist beserta halaman detailnya.
- File baru: `music/playlist.mjs`, `tests/playlist.test.mjs`. Diubah: `music/music.js`, `music/music.css`, `firestore.txt`.
- **Publish ulang `firestore.txt`** (rule `users/{u}/musicPlaylists/{id}`). Tanpa itu playlist tetap jalan, hanya tersimpan di perangkat.
- Tes: `npm test`.