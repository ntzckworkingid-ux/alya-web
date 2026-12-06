# komik (Webtoon)
Semua file komik ada di folder ini.

```
komik/
  js/komik.js        UI: katalog, detail, pembaca (createKomik)
  js/model.mjs       normalizer respons API + chapterNo() (nomor chapter saja)
  css/catalog.css    kartu, grid, pencarian, tab hari, "Lanjutkan baca"
  css/detail.css     halaman detail + daftar chapter
  css/reader.css     pembaca (bar, strip gambar, dock)
  css/responsive.css lebar isi per layar (HP / tablet / laptop / desktop)
  css/shell.css      navigasi per layar: bar bawah / rail kiri / bar atas / sidebar
```
Titik sambung ke app:
- lib/chat.js         : `import { createKomik } from "../komik/js/komik.js"`
- app/layout.js       : import kelima file css di atas
- app/api/komik/*     : tetap di sini (aturan Next.js untuk route), memakai `komik/js/model.mjs`
- tests/komik.test.mjs: tes model + route

Tampilan chapter: hanya nomor ("Episode 198" -> 198, "Chapter 01" -> 01, "#70" -> 70). Nol di depan dipertahankan; kalau judul tanpa angka, dipakai `episode_no` dari URL Webtoon.