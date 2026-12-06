# Bot downloader (all in one) - v2

Cara kerja seperti bot WhatsApp: perintahmu muncul sebagai pesan biasa, lalu **Alya Bot membalas di grup dan semua anggota bisa melihat**.

| Perintah | Fungsi |
|---|---|
| `.menu` | Daftar perintah. Ketuk satu baris untuk mengisi kolom ketik |
| `.dl <link>` | Satu-satunya perintah unduh. Link dari platform mana pun (TikTok, YouTube, Instagram, dst.) |
| `.amfind <link atau kata kunci>` | AM Finder (lihat AMFIND-V7.md) |

Perintah lama `.tt .yt .ig .fb .tw .pin .th .sp .aio .download` sudah dihapus.

**Hasil `.dl` = tombol unduh**, bukan pemutar: bot membalas kartu kecil (sampul, judul, pembuat) dengan tombol *Unduh video*, *Unduh foto* / *Unduh semua* (+ tombol per foto), dan *Unduh audio*. Video / foto tidak ditampilkan di chat. Bila link CDN sudah kedaluwarsa saat diklik, link diambil ulang otomatis sekali.

Penyedia: `https://api.kyzzz.xyz/api/download/aio?url=<link>&quality=720p&apikey=...` (kualitas bawaan di `setting.js` > `bot.aio.quality`). Apikey = env `APIKEY_KYZZZ`. Diagnosa: set `AIO_DEBUG=1`, buka `/api/aio?url=<link>&raw=1` untuk melihat JSON mentah penyedia.

Ketik `.` untuk saran perintah. Jeda 5 detik antar perintah per pengguna.

## WAJIB setelah update ini
1. **Publish `firestore.txt` terbaru** ke Firestore Rules (ada fungsi baru `aioOk` dan `pxOk`). Sebelum dipublish, balasan bot tetap muncul tapi hanya untuk pengetik.
2. `AIO_SECRET` dan `APIKEY_KYZZZ` wajib diisi di `.env.local` / env Vercel (tidak ada lagi nilai di kode).

## Kenapa video sebelumnya tidak bisa diputar/disimpan
URL CDN langsung dari penyedia sering menolak hotlink dan tidak mengizinkan CORS/Range. Sekarang semua media lewat `/api/aio/media` (proxy bertanda tangan, mendukung Range), jadi bisa diputar, digeser, dan diunduh (`?dl=`).

## Berkas
- `app/api/aio/route.js` panggil penyedia, ubah semua URL ke proxy bertanda tangan.
- `app/api/aio/media/route.js` proxy video/foto/audio (verifikasi tanda tangan, tolak host internal & isi non-media, dukung Range).
- `lib/aio-sign.mjs`, `lib/aio-normalize.mjs`, `lib/player.mjs`, `lib/bot-cmd.mjs`, gaya `.bcmd` dan `.pl` di `app/globals.css`.
- `firestore.txt` rules baru. `npm test` untuk tes.

## Batasan
- Link CDN dari penyedia kedaluwarsa (biasanya jam-hari). Pesan lama bisa berbunyi "Video tidak bisa diputar"; kirim ulang perintahnya. Agar permanen, hasil perlu disalin ke Supabase (belum dibuat).
- Video lewat proxy memakai bandwidth/durasi function Vercel (maxDuration 60 dtk). Untuk video besar dan banyak pengguna, pertimbangkan paket yang sesuai.
- Pesan bot yang dibagikan menyimpan max 1 kualitas video, 20 foto.