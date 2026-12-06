# Dracin: katalog dilengkapi (v2)

Masalah: katalog Dracin hanya dari `action=home`, lalu versi pertama hanya memuat 12 topik sehingga baru sekitar 49 judul.

Perubahan:
- `dracin/model.mjs`: ±300 topik (`TOPIC_GROUPS`), `mergeBooks`, parser `homeBooks`/`searchBooks` lebih longgar.
- `dracin/dracin.js`: antrean (topik, halaman) dimuat otomatis di latar belakang, halaman 2–3 per topik bila upstream mendukung, berhenti otomatis bila tidak ada judul baru, grid ditambah secara inkremental, tombol "Lanjutkan memuat drama".
- `app/api/dracin/route.js`: `search` menerima `page` 1–10; batas permintaan naik ke 240/menit.
- Tes: `tests/dracin.test.mjs`, `tests/dracin-route.test.mjs`.

Kuota: sekali muat penuh bisa memakai ratusan permintaan ke Kyzzz, lalu di-cache 30 menit di browser. Kalau kuota terbatas, kecilkan `TOPIC_GROUPS` atau `MAX_TOPIC_PAGE` / `IDLE_BATCHES_STOP` di `dracin/dracin.js`.