# Music

Tab **Musik** (bergaya Apple Music). Engine utama: scraper **YouTube Music** (InnerTube WEB_REMIX, `lib/server/ytmusic.mjs`).
Scraper lama **gdstudio** (`music-api.gdstudio.xyz`, oleh Daps / Xyrcodex; netease, joox, bilibili) kini jadi **cadangan**: dipakai otomatis kalau YouTube Music gagal atau hasilnya kosong.

```
lib/server/ytmusic.mjs   scraper YouTube Music lengkap (hanya server)
music/model.mjs   fungsi murni: parser hasil gdstudio, id lagu, penggabung hasil antar platform, pemilih stream, helper waktu
music/music.js    UI: Jelajah/Favorit/Terakhir, pencarian, mini player, pemutar penuh, antrean, Media Session, section profil
music/music.css   semua gaya (kelas berawalan mu-), memakai variabel tema Alya
app/api/music     proxy server (daftar action di bawah)
tests/music.test.mjs     engine cadangan gdstudio
tests/ytmusic.test.mjs   engine YouTube Music, fallback, Range, info
```

## Tampilan
Bergaya **Apple Music**, warna tetap mengikuti tema aplikasi (Bawaan / Putih polos / Hitam polos lewat variabel di `globals.css` dan `theme-plain.css`; aksen = `--tag`, hati = `--mention`).
- Judul besar (Dengarkan Sekarang / Favorit / Terakhir Diputar / Cari), kolom cari abu-abu, kontrol segmen ala iOS.
- Rak "Dengarkan Sekarang": kartu besar dengan label kecil di atas sampul untuk rak pertama, sisanya sampul persegi tanpa kotak/border, judul rak dengan tanda panah (ketuk = cari).
- Daftar lagu tanpa kartu: sampul 48px, garis pemisah tipis, ikon equalizer di atas sampul lagu yang sedang diputar, durasi tampil di layar lebar.
- Favorit: tombol Putar dan Acak berdampingan.
- Mini player: hanya judul + putar/jeda + berikutnya (tetap bisa digeser, pegangan tak terlihat).
- Pemutar penuh: latar sampul dikaburkan, sampul mengecil saat dijeda, sisa waktu bertanda minus, volume (disembunyikan di iOS karena tidak bisa diatur lewat JS), tombol Lirik dan Antrean. Acak/ulang ada di panel Antrean seperti Apple Music. Layar lebar: kontrol kiri, antrean/lirik kanan.
- Tanpa animasi apa pun (mengikuti `app/no-motion.css`).

## Action API (`/api/music?action=...`)
| action | parameter | isi |
|---|---|---|
| `search` | `q`, `filter` = songs (default), videos, albums, artists, playlists, community_playlists, all | lagu: YouTube dulu, gdstudio kalau gagal/kosong. Filter lain khusus YouTube (balasan `items` berisi kartu `{kind,b,title,subtitle,image}`; `all` membalas `all:{top,songs,videos,albums,artists,playlists}`) |
| `suggest` | `q` | saran pencarian |
| `stream` | `id` | audio diproxy, mendukung Range. Gagal di YouTube -> dicari di gdstudio lewat judul + artis |
| `download` | `id`, `format` (m4a asli / `mp3` butuh ffmpeg), `name` | unduh sebagai lampiran |
| `related` (`queue`) | `id` (yt_) | antrean radio |
| `more` | `id` (yt_) | rak "Terkait" halaman lagu |
| `lyrics` | `id` (yt_) atau `q` | lirik + sumber |
| `track` | `id` (yt_) | info video |
| `album` / `artist` / `playlist` | `b` (browseId), `limit` (playlist) | isi halaman |
| `charts` | `country` (2 huruf, default ZZ) | lagu, video, trending, artis teratas |
| `explore`, `home`, `moods`, `mood` | `params` (mood) | rak jelajah |
| `cover`, `thumb` | `p`+`id`, atau `id`/`b` + `quality` | redirect ke gambar |
| `diag` | | engine, fallback, platform |

## Cara kerja
- cari: YouTube Music (`filter=songs`, lalu `videos` kalau kosong). Hasil membawa durasi dan cover. Kalau error/kosong, `types=search` ke tiap platform gdstudio sekaligus, hasil digabung selang-seling dan duplikat dibuang.
- putar `yt_<videoId>`: `getAudioStream` (client VISIONOS, lalu ANDROID_VR), audio diproxy lewat `/api/music?action=stream`. Header `Range` diterjemahkan ke parameter `range=a-b` milik googlevideo, jawaban 206 dengan Content-Range. URL di-cache sampai mendekati `expire`.
- putar gdstudio: `types=url` (bitrate 320, lalu 192, 128), Referer bilibili ditambahkan, URL http dinaikkan ke https dengan cadangan http.
- lagu terkait (antrean otomatis): YouTube `related`; kalau kosong atau lagu dari gdstudio, cari lagu lain dari artis lagu terakhir.
- lirik: tombol "Lirik" di pemutar penuh (`action=lyrics`).
- `fetch` dipakai lebih dulu untuk gdstudio, kalau ditolak jatuh ke `curl`.

## ID lagu
`yt_<videoId 11 karakter>` untuk YouTube Music; `<platform>_<url_id base64url>` untuk gdstudio, contoh `netease_MTkwMTM3MTY0Nw`. Favorit lama dengan id gdstudio tetap valid.

## Env opsional (Vercel)
`MUSIC_ENGINE` (`ytmusic` default, atau `gdstudio` untuk mematikan YouTube), `YTMUSIC_COOKIE` (header cookie atau teks Netscape; opsional, untuk lagu yang butuh login), `YTMUSIC_GL` (negara, default US),
`MUSIC_API_BASE`, `MUSIC_PLATFORMS` (contoh `netease,joox`), `MUSIC_BITRATE` (999, 740, 320, 192, 128; default 320), `MUSIC_LIMIT` (hasil per platform gdstudio, default 10).
Tanpa env apa pun semuanya jalan. File `ytmusic.txt` / `ytcook.txt` (cookie Netscape) di folder `lib/server` atau root proyek juga dibaca.

## Favorit
`users/{uid}/musicFavorites/{trackId}` (`id,title,artist,dur,image,savedAt`). **Wajib publish ulang `firestore.txt`**: rule id lagu menerima `yt_...` sekarang.
Favorit tampil di tab Musik dan di bagian "Lagu favorit" pada profil siapa pun.

**Profil**: kartu poster besar (judul, artis, hati) dengan tombol putar/jeda, sebelumnya/berikutnya, dan bilah progres yang bisa diketuk atau digeser (panah kiri/kanan = 5 detik). Di bawahnya daftar favorit dengan poster dan hati; mengetuk hati di profil orang lain menyimpan lagu itu ke favoritmu. Memakai mesin audio yang sama dengan tab Musik, jadi mini player tetap muncul saat sheet profil ditutup.

## Batas
- Stream lewat fungsi Vercel memakai bandwidth fungsi; `maxDuration` 60 detik per request, pemutar otomatis meminta ulang dengan Range.
- YouTube kadang mengubah InnerTube atau memblokir IP datacenter; saat itu gdstudio mengambil alih otomatis. Scraper YouTube belum diuji ke server asli di lingkungan ini (tanpa internet), hanya lewat tes dengan jaringan palsu.
- Konversi mp3 butuh `ffmpeg` di server (tidak ada di Vercel); tanpa itu `download` membalas 501 dan m4a asli tetap bisa diunduh.

## V2: responsif + playlist (gaya Apple Music)
- **Bug overflow diperbaiki**: `.mu` memakai `margin-inline:auto` di dalam flex-column `.wa-page-body`, sehingga lebarnya ikut rak horizontal (1296px di HP) dan kolom cari/tab terpotong. Kini `width:100%`.
- **Responsif**: HP (320px ke atas), tablet, laptop, PC lebar. Mulai 960px muncul sidebar pustaka (Dengarkan Sekarang, Favorit, Terakhir Diputar, Semua Playlist + daftar playlist); di bawah itu tab segmen Dengarkan/Playlist/Favorit/Terakhir. Rak punya tombol panah di perangkat berpointer. Mini player di layar lebar punya sebelumnya + bilah progres.
- **Playlist**: buat, ubah nama/deskripsi, hapus, tambah lagu (menu ⋯ > Tambah ke Playlist, bisa banyak lagu sekaligus dari album/playlist YouTube), hapus lagu, ubah urutan (mode pensil), sampul mozaik 2x2, total durasi. Data: `users/{uid}/musicPlaylists/{id}` (maks. 50 playlist, 300 lagu), cadangan di localStorage (`musicPl:<uid>`); selama server menolak (rules belum dipublish) playlist tetap jalan lokal dan otomatis diunggah saat berhasil.
- **Menu lagu (⋯ atau klik kanan)**: Putar Berikutnya, Putar Terakhir, Tambah ke Playlist, Favorit, Hapus dari Playlist, Salin Tautan. Antrean di pemutar penuh bisa menghapus lagu.
- **Pencarian**: chip Lagu / Album / Artis / Playlist; halaman detail Album, Artis, dan Playlist YouTube dengan tombol Kembali (Esc juga).
- Logika murni ada di `music/playlist.mjs` (tes: `tests/playlist.test.mjs`). **Wajib publish ulang `firestore.txt`.**
## V3: tampilan ala GemaMusic
- **Navigasi bawah (HP/tablet)**: pill mengambang di atas nav aplikasi: **Beranda, Baru, Radio, Perpus, Cari** (aktif = biru). Di layar lebar (960px ke atas) diganti sidebar dengan item yang sama + Favorit, Terakhir Diputar, dan daftar playlist.
- **Beranda**: rak seperti sebelumnya, judul rak lebih besar, kartu besar berlabel kecil di atas.
- **Baru**: rak dari `action=explore` (album/single baru, lagu terbaik, dll.) + rak **Top 100** per negara (ID, Global, US, GB, JP, KR, MY) yang membuka halaman peringkat dari `action=charts`.
- **Radio**: 9 stasiun bergradasi (hits Indonesia, pop, anime, lofi, dst.). Ketuk = mencari lagu stasiun itu, diacak, lalu antrean otomatis lewat lagu serupa.
- **Perpus**: Favorit, Terakhir Diputar, dan semua Playlist. **Cari**: kolom cari + kisi "Jelajahi Semua" (genre).
- **Detail** (album, artis, playlist, peringkat): header berwarna mengikuti sampul, tombol Acak (bulat), Putar (pil), dan + (bulat); lagu bernomor untuk album/playlist YouTube/peringkat.
- **Pemutar penuh**: tombol teks **Lirik / Antrean (n) / Serupa** (Serupa = `action=related`). Mini player punya garis progres merah di atas.
- Berkas: `music/music.js`, `music/music.css`. Tanpa perubahan API atau rules.
