# Update Musik: YouTube Music jadi engine utama, gdstudio jadi cadangan

- Baru `lib/server/ytmusic.mjs`: scraper YouTube Music lengkap (search + filter, saran, audio, info video, lirik, antrean, terkait, album, artis, playlist dengan continuation, charts per negara, explore, home, mood, thumbnail, unduh).
- Bug scraper asal yang diperbaiki: `getLyrics` dan `getQueue` memakai `options` yang tidak ada (ReferenceError), `getCharts/getExplore` mengabaikan cookie, nama artis mengandung "ep" dibaca sebagai album, `apiKey` kosong ikut terkirim, `getThumbnail` mengunduh audio hanya untuk judul, ffmpeg tidak ditunggu sampai selesai.
- `app/api/music/route.js`: YouTube dulu, gdstudio otomatis kalau gagal/kosong (pencarian dan stream). Action baru ada di `music/README.md`.
- ID lagu baru `yt_<videoId>`; id gdstudio lama tetap valid.
- UI: antrean otomatis dari `related` YouTube, tombol Lirik di pemutar penuh, durasi langsung tampil.
- **Wajib publish ulang `firestore.txt`** (rule favorit menerima `yt_...`).
- Tes: `npm test` (tests/music.test.mjs untuk gdstudio, tests/ytmusic.test.mjs untuk YouTube).