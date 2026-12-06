# Komik pindah ke API kyzzz (Webtoon)

- Sumber lama onlym/komiku diganti `https://api.kyzzz.xyz/api/manga/webtoon/*` (home, search, detail, download, jadwal).
- Env server: `APIKEY_KYZZZ=<isi-kunci-kamu>` (atur di `.env.local` dan Vercel > Settings > Environment Variables, lalu redeploy). Kunci tidak ditulis sebagai fallback di source code dan tidak dikirim ke browser. `APIKEY_ONLYM` tetap dipakai fitur lain.
- Katalog: Beranda, cari judul, dan tab hari (Sen-Min) dari endpoint jadwal. Filter genre/tipe/urutan dihapus karena API tidak punya.
- `search` meneruskan kata kunci melalui parameter `query`; `detail` menerima URL daftar komik penuh melalui parameter `url`; `download` menerima URL episode `/viewer` untuk mengambil gambar chapter. Server hanya meneruskan host webtoons.com.
- Normalizer detail mendukung metadata komik dan daftar episode yang dibungkus di `result`, `data`, atau `comic`, termasuk beberapa variasi nama field.
- Gambar yang diblokir hotlink otomatis dicoba ulang lewat `/api/komik/img` (Referer webtoons.com).