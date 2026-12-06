# Update: menu "Stream", LK21 lengkap, perbaikan donghua movie

## 1. Menu Anime -> Stream
Nama menu, judul halaman, tab, kolom cari, dan teks bantu sekarang "Stream" (anime + donghua + film). Kunci internal tetap `anime` (`?tab=anime`, id Firestore, favorit, riwayat), jadi data lama dan tautan lama tetap jalan.
Diubah: `lib/chat.js` (menu & pintasan), `lib/anime.js` (judul, placeholder, aria-label), `lib/seo.js`.

## 2. LK21 (film) lengkap
Semua endpoint yang kamu berikan dipakai:

| Endpoint upstream | Dipakai untuk |
|---|---|
| `home` | Bagian "LK21 · Terbaru / Populer / ..." di **beranda Stream (tab Pilihan)** dan di tab LK21 |
| `search?query&page` | Pencarian umum (digabung dengan anime & donghua) + katalog tab LK21 |
| `genres` | Chip Genre di tab LK21 |
| `years` | Chip Tahun di tab LK21 |
| `detail?url` | Halaman detail film (poster, sinopsis, genre, rating, kualitas) + daftar episode bila series |
| `stream?url` | Pemutar (embed / file langsung / OK.ru) + unduhan |

- Tab baru **LK21**: Beranda | Genre | Tahun, dengan paging.
- ID film: `lk-<slug>` (slug = bagian akhir URL halaman LK21). Film = satu tayangan, tombolnya "Tonton sekarang", bukan "Mulai Eps 1".
- Film LK21 **tidak** dicocokkan ke Jikan/Kitsu (database anime), supaya skor/genre/poster anime tidak salah menempel.
- Kegagalan LK21 tidak menggagalkan beranda anime, dan sebaliknya.

### Env (server)
- `APIKEY_LK21` = kunci untuk layanan streaming kyzzz (dari curl-mu: `kyzz78575919194`). Kalau kosong, dipakai `APIKEY_KYZZZ`. **Atur di `.env.local` dan Vercel > Environment Variables, lalu redeploy.** Kunci tidak ditulis di source dan tidak dikirim ke browser.
- Opsional: `LK21_API_URL`, `LK21_SITE_URL` (domain situs LK21 saat ini, default `https://tv10.lk21official.cc`; otomatis ikut domain yang dikirim upstream).

### Catatan jujur (belum terverifikasi ke API asli)
Lingkungan pengembangan tidak punya jaringan, jadi bentuk respons asli LK21 belum pernah dilihat. Pembaca respons dibuat longgar (beberapa nama field) dan diuji dengan data tiruan (`tests/lk21-route.test.mjs`). Hal yang perlu dicek setelah deploy:
- **Genre / Tahun**: API tidak punya endpoint daftar per genre/tahun, jadi hasilnya diambil dari `search` (kata kunci = nama genre / tahun) lalu disaring. Bisa kurang lengkap dibanding situs aslinya.
- **Poster**: dipakai langsung dari URL upstream. Kalau domain poster memblokir hotlink, kartu menampilkan placeholder inisial.
- **Series**: episode dibaca dari daftar `episodes` di `detail` (tiap episode butuh `url`/`slug`). Kalau bentuknya beda, series tampil sebagai satu tayangan.

## 3. Donghua movie tanpa episode
Penyebab: daftar episode hanya menerima entri yang punya nomor, jadi movie/OVA (entri tanpa nomor, atau tanpa daftar sama sekali) menghasilkan 0 episode.
Perbaikan (`app/api/anime/route.js`):
- Entri tanpa nomor diberi nomor urut 1..n.
- Tipe Movie / OVA / ONA / Special (atau judul "movie") tanpa daftar sama sekali jadi **satu tayangan** (`dh-<slug>_e1`).
- Daftar "terkait / rekomendasi" tidak ikut terhitung sebagai episode.
- Seri biasa yang memang belum punya episode tetap kosong (tidak dibuat-buat).
- UI: movie tampil "Tonton sekarang", bukan "Episode 1".

Tes: `tests/lk21-route.test.mjs` (12 tes: LK21 + donghua movie). Cache service worker dinaikkan ke `alya-anime-v9-stream`.

## Perbaikan tab Film (IDLIX) - v14
- Teks "null" di samping tombol "Coba lagi": `replaceChildren(null)` mengubah null jadi teks. Semua pemanggilan di `idlix/idlix.js` kini lewat `fill()` yang membuang null/false.
- Pesan error tab Film sekarang "Sumber film ..." (bukan "anime") dan selalu membawa "Kode sumber: ..." (mis. `upstream 403`, `koneksi ENOTFOUND`, `daftar kosong`). Sebelumnya kegagalan beranda ditelan sehingga penyebab tidak kelihatan.
- Cache service worker: `alya-anime-v14-idlix`.