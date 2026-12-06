# Update: film IDLIX diganti DRAKOR (api.theresav.eu)

Seluruh sumber film IDLIX (onlym.my.id) dihapus. Tab **Film** sekarang jadi tab **Drakor** dengan sumber
`https://api.theresav.eu/api/drama/drakorku`. Bentuk respons sudah dicocokkan dengan contoh respons asli.

| Endpoint upstream | Isi sebenarnya | Dipakai untuk |
|---|---|---|
| `/latest` | record **episode** (`id` = id video, `catId` = id drama, `videoCount`) | "Drakor Terbaru" di beranda + tab Drakor > **Terbaru**; satu kartu per drama (duplikat episode dibuang) |
| `/tv` | **siaran TV live** (`name`, `url` m3u8), bukan drama | Tab Drakor > **TV Live** + bagian "Drakor TV Live" |
| `/category?category=Romance` | record episode per kategori | Tab Drakor > **Kategori** + 4 baris kategori di beranda Drakor |
| `/search?query=Ceo` | record episode | Pencarian gabungan (anime + donghua + drakor) |
| `/detail?id=` | **satu episode** (id video) | Hanya untuk mengambil `videoCount` bila belum ada di daftar |
| `/stream?id=<catId>&episode=&quality=` | url mp4 + info seri (judul, sinopsis HTML, genre, tahun, rating) | Pemutar + halaman detail drama |

## Kunci API
- Env server **`APIKEY_THERESAV`** (isi di `.env.local` dan Vercel > Settings > Environment Variables, lalu redeploy).
- Dikirim lewat header `x-apikey`, hanya dari server, tidak pernah ke browser dan tidak ditulis di source code.
- Opsional: `DRAKOR_API_URL` untuk mengganti base URL. `APIKEY_ONLYM` dan `IDLIX_API_URL` dihapus dari `.env.example`.

## Cara kerja
- ID drama = `catId`: drama `dk-<catId>`, episode `dk-<catId>_e<nomor>`, TV live `dk-tv<id>`. ID lama `ix-` / `lk-` tidak dibaca lagi.
- Jumlah episode = `videoCount` (dari daftar; kalau belum ada: `/stream` -> `videoId` -> `/detail`).
- Video upstream berupa `http://host:28835/...mp4` (http + port) tidak bisa diputar langsung di halaman https, jadi disalurkan lewat
  `/api/aio/media` (bertanda tangan, mendukung seek / Range, butuh `AIO_SECRET`). Kualitas `hd` dan `sd` diminta bersamaan lalu digabung.
  Tombol unduh juga lewat proxy ini.
- Sinopsis (HTML) diubah jadi teks biasa. Poster = `thumbnail`.
- Route `/api/anime`: `r=drakor` (beranda / `kind=latest|tv` / `category=` / `q=`), `r=drakorgenres`; `detail`, `episodes`, `stream` mengenali ID `dk-`.
- Halaman >1 yang isinya sama dengan halaman 1 (upstream mengabaikan `page`) dianggap habis.
- Cache service worker `alya-anime-v12-drakor`. Tes: `tests/drakor-route.test.mjs`.

## Belum terverifikasi
Respons `/category` dan `/search` belum pernah dilihat (dibaca dengan asumsi sama seperti `/latest`), `?page=` untuk `/latest` dan `/category`
belum dicoba, dan siaran TV live (m3u8 dari domain lain) bisa gagal kalau server siarannya tidak mengizinkan CORS.
Kalau error, JSON dari `/api/anime?r=...` membawa `detail` (kode HTTP upstream + nama field), tanpa kunci / URL.