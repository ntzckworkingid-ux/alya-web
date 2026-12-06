# Update: Jadwal tayang anime

Tab **Jadwal** di halaman Anime sekarang berupa:
- Strip 7 hari (mulai hari ini, WIB), hari terpilih diberi warna.
- Catatan "Jam tayang dalam WIB".
- Timeline: jam di kiri dengan garis progres, kartu poster + judul + "Eps N · Sudah/Belum tayang hari ini" di kanan. Titik hijau = sudah tayang.
- Ketuk kartu untuk membuka detail anime (atau memilih anime saat mode Rekomendasi).

File: `lib/anime-schedule.mjs` (logika), `lib/anime.js` (tampilan), `app/globals.css` (gaya, bagian "Jadwal tayang anime"), `tests/anime-schedule.test.mjs`.
Catatan: pembacaan jam & nomor episode dari sumber dibuat toleran terhadap beberapa nama kolom (time/jam/release_time, episode/eps/last_episode).

## Sumber jadwal (update)
Route `schedule` sekarang mengambil jadwal dari `https://www.sankavollerei.web.id/anime/samehadaku/schedule` (bisa diganti lewat env `SCHEDULE_API_URL`), satu panggilan untuk 7 hari, dicache 10 menit. Tiap judul dicocokkan ke katalog streaming supaya kartu bisa dibuka; yang tidak ketemu tetap tampil tapi tidak bisa dibuka. Kalau sumber gagal, dipakai sumber lama. Sumber ini tidak punya nomor episode, jadi teks status hanya "Sudah/Belum tayang hari ini".

## Genre, detail, episode dari Samehadaku (update)
- Filter genre: sumber utama `.../samehadaku/genres/<genre>?page=N` (30 judul/halaman). Genre yang tidak ada di sana atau sumber gagal -> Jikan seperti sebelumnya.
- Judul yang ketemu di katalog streaming memakai id katalog (bisa ditonton). Yang tidak ketemu memakai id `sh-<slug>`: detail (sinopsis, status, tipe, musim, skor) dan daftar episode lengkap diambil dari `.../samehadaku/anime/<slug>`.
- Episode `sh-…` diputar langsung di pemutar situs (lihat bagian Stream).
- Alamat dasar bisa diganti lewat env `SAMEHADAKU_API_URL`.

## Stream episode Samehadaku (update)
Route `stream` untuk id `sh-<episodeId>` membaca `.../samehadaku/episode/<id>`:
- `defaultStreamingUrl` jadi server utama ("Default", dipilih otomatis).
- Sampai 6 server tambahan (prioritas 720p, 480p, 1080p, 360p) diselesaikan lewat `.../samehadaku/server/<serverId>`; yang gagal dibuang. Bisa dipilih di tombol Kualitas.
- Tautan unduhan (MKV/MP4/x265, Gofile, Pixeldrain, dll.) masuk ke menu Unduh.
- Episode berikutnya diambil dari `nextEpisode`. Hanya URL https yang dipakai.

## Pencarian gabungan (update)
Route `search` memanggil katalog streaming dan `.../samehadaku/search?q=` bersamaan (halaman 1). Hasil katalog tampil dulu, lalu judul Samehadaku yang belum ada di katalog (id `sh-<slug>`). Hasil Samehadaku yang berupa episode atau batch dibuang; hanya halaman `/anime/` yang dipakai, maksimal 20. Kalau salah satu sumber gagal, sumber lainnya tetap dipakai.

## Donghua (update)
Sumber: `https://www.sankavollerei.web.id/anime/donghua` (ganti lewat env `DONGHUA_API_URL`). ID aplikasi: `dh-<slug>`.
- **Tab Donghua** (baru): Beranda (`/home/<page>` -> "Rilis terbaru" + "Tamat"), filter genre (`/genres/<genre>/<page>`) dan tahun (`/seasons/<tahun>`).
- **Jadwal:** donghua (`/schedule`, hanya nama hari, tanpa jam; hari "Acak" diabaikan) ditaruh setelah anime berjam, berlabel "Donghua · Jadwal hari ini".
- **Detail & episode:** slug yang memuat `-episode-` dibaca lewat `/episode/<slug>` (info seri + daftar episode). Slug seri biasa lewat `/detail/<slug>`, dibaca longgar karena bentuk responsnya belum diketahui.
- **Stream:** server dari `/episode/<slug>` (`streaming.main_url` jadi server utama, lalu server lain), diputar di iframe pemutar situs. Unduhan (tautan mirror) digabung per URL.
- Poster dari `anichin.moe` dan `v2.samehadaku.how` ditambahkan ke proxy gambar sebagai cadangan.

Catatan pemutar: iframe untuk episode `dh-`/`sh-` memakai `referrerpolicy="origin"` (bukan `no-referrer`) karena sebagian server embed menolak permintaan tanpa asal situs.

> **Diganti:** sumber Donghua sekarang `api.kyzzz.xyz` (lihat `UPDATE-DONGHUA-KYZZZ.md`). Bagian sankavollerei di atas sudah tidak dipakai untuk donghua.