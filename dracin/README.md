# Dracin

Modul Dracin (sumber Dramabox) terpisah dari modul Anime dan Komik.

- `dracin.js`: katalog dua kolom, pencarian, filter kategori/tag/peringkat/baru tayang, halaman detail dan pemilihan episode, lalu pemutar video vertikal dengan autoplay, like, dan komentar.
- `dracin.css`: seluruh gaya katalog, detail, dan pemutar Dracin.
- `model.mjs`: normalisasi respons home/browse/feed/search/detail/stream, tag, kategori, dan jumlah tayang.
- API proxy berada di `app/api/dracin/route.js` karena Next.js mewajibkan route berada di folder `app/api`.

Sumber: `https://api.kyzzz.xyz/api/streaming/dramabox/{home,browse,feed,detail,stream,search}` dengan `locale=in`.

| Aksi proxy `/api/dracin` | Parameter | Endpoint sumber |
|---|---|---|
| `home` | – | `home` |
| `browse` | `category_id`, `page` (1–50) | `browse` |
| `feed` | `position` (mis. `top-hits`), `page` (1–50) | `feed` |
| `search` | `q`, `page` (1–10) | `search` (`query`) |
| `detail` | `drama_id` | `detail` |
| `stream` | `drama_id`, `episode` (1–999) | `stream` |

Alur pengguna: tab Dracin → pilih poster di katalog → baca detail/tag/episode → Tonton → scroll video vertikal.

Katalog: `home` dimuat dulu, lalu feed `top-hits` dan setiap kategori (dibaca dari respons `home`; bila tidak ada, memakai `DEFAULT_CATEGORIES` di `model.mjs`) dimuat halaman demi halaman di latar belakang. Sumber yang tidak lagi memberi judul baru berhenti sendiri. Hasil dipakai ulang 30 menit. Tambah posisi feed lain lewat `FEED_POSITIONS`, kategori bawaan lewat `DEFAULT_CATEGORIES`.

Tag: tampil di kartu katalog, halaman detail, dan pemutar; filter **Tag** dan **Kategori** terpisah.

ID episode untuk like/komentar berbentuk `{drama_id}_{nomor}` (cocok dengan aturan `dracinEps` di `firestore.txt`). Pemutaran memakai nomor episode, bukan video id.

Konfigurasi server memakai `APIKEY_KYZZZ` yang dipakai bersama endpoint Webtoon. Isi nilainya di `.env.local` dan Environment Variables Vercel. Jangan menaruh API key di file frontend. Batas permintaan route: 240/menit per IP.