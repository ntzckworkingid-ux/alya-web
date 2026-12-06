# Update V7: `.amfind` + perbaikan video/foto

## Perintah baru: `.amfind` (AM Preset, Alight Motion)
| Perintah | Fungsi |
|---|---|
| `.amfind <link TikTok>` | `api.kyzzz.xyz/api/tools/amfind?url=<link>` |
| `.amfind <kata kunci>` | `...amfind?q=<kata+kunci>` (dikirim juga sebagai `query`) |
Alias: `.amfinder`. Balasannya teks yang dibagikan ke grup:

```
[ AM PRESET FOUND ]
─────────────────
Video  : https://www.tiktok.com/@...
Author : @...
Preset : 3 tersedia
─────────────────

1. [5MB] Judul preset
   https://alightcreative.com/am/share/...
   By: @pembuat
```
Tautan bisa diketuk, ada tombol "Salin semua". Untuk pencarian, kepalanya `Query  : <kata kunci>`.

Apikey memakai env `APIKEY_KYZZZ` (`.env.local` / Vercel). Bukan di `setting.js` karena file itu ikut ke browser.
Route: `app/api/amfind/route.js`. Pembaca hasil: `lib/find-normalize.mjs`.

Penyedia sekarang kyzzz. Bentuk JSON-nya belum diuji dengan API asli, jadi pembacanya toleran (cari larik objek berjudul, ambil tautan, jenis, ukuran, rasio, pembuat; tautan Alight Motion / Drive / XML berupa string biasa juga diambil).
Kalau hasil tidak sesuai: set env `AMFIND_DEBUG=1`, buka `/api/amfind?q=i+will+be+fine&raw=1`, lalu kirim JSON-nya supaya pembacanya disesuaikan.

## Perbaikan video tidak bisa diputar / foto sebagian gagal
1. **Link CDN kedaluwarsa** (penyebab utama pesan lama). Pesan sekarang menyimpan link/kata kunci asal (`src`/`q`). Saat video, foto, atau audio gagal dimuat, link diambil ulang sekali dan kartunya diganti otomatis. Pemutar layar penuh juga menyegarkan sendiri.
2. **Safari/iOS** butuh balasan `206`. Banyak CDN membalas `200` penuh untuk Range. Sekarang proxy memotongnya sendiri dan membalas `206` dengan `Content-Range`.
3. **Referer per CDN** (TikTok, Instagram, Facebook, X, Pinterest, YouTube, Spotify). Tanpa ini sebagian foto ditolak CDN.
4. **Batas laju proxy** 90/menit per IP terlalu kecil: slide 20 foto + beberapa video langsung kena 429, jadi sebagian foto kosong. Sekarang 600/menit (URL sudah bertanda tangan).
5. Tipe `binary/octet-stream` dulu ditolak (415); sekarang diterima dan ditebak dari ekstensi. Permintaan upstream memakai `Accept-Encoding: identity` supaya `Content-Length` tidak tidak cocok. Metode `HEAD` ditangani.
6. Panjang URL proxy di Firestore naik dari 1500 ke 3000 karakter (link YouTube panjang dulu membuat pesan gagal dibagikan).
7. m3u8 (HLS) diturunkan prioritasnya, mp4 didahulukan; foto `.heic` dibuang bila ada versi jpg/webp-nya.

## WAJIB
1. **Publish `firestore.txt` terbaru** ke Firestore Rules (field baru `src`, `q`, `rows`, `txt`, jenis `find` dan `am`, tautan `k=l`).
2. Deploy ulang. `npm test` (tes `anime.test.mjs` butuh `npm install` untuk jsdom).

## Batasan
- Pesan lama yang dibuat sebelum update ini tidak punya link asal (`src`), jadi tetap tidak bisa disegarkan. Kirim ulang perintahnya.
- Foto HEIC yang jadi satu-satunya versi tetap tidak tampil di Chrome/Firefox.
- Video HLS saja (tanpa mp4) belum didukung di kartu.