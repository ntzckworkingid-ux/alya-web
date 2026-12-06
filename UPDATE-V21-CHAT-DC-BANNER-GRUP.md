# V21: gaya chat "DC", banner grup custom, mode hemat baru

## Gaya chat ala Discord (tapi tetap Alya)
- Aktif otomatis. Matikan di Pengaturan > Tampilan > "Gaya chat ala Discord" (kembali ke bubble lama).
- Semua pesan rata kiri; nama + role + jam satu baris; teks tanpa bubble; pesan beruntun dirapatkan dan jamnya muncul di gutter saat disorot.
- Bubble kustom/efek yang dipilih member tetap tampil sebagai kartu.
- Tombol reaksi/balas: toolbar melayang saat disorot (mouse), kecil di bawah teks (layar sentuh).
- Ciri khas: avatar bulat dengan border, garis aksen pastel untuk pesanmu, pemisah tanggal bergaris.
- Berkas: `lib/chat.js` (`.wt`, `.gt`), `app/globals.css` (blok "GAYA CHAT DC"), `app/layout.js` (kelas `dc` awal).

## Banner grup custom (founder saja)
- Panel > Komunitas: pilih banner GIF/PNG/JPG/WebP + border (none, gold, mint, violet, ocean, rgb, candy).
- Tampil di atas daftar chat dan di halaman Komunitas. GIF di atas 280 KB butuh hosting (Supabase/Cloudinary di setting.js), maksimal `gifMax` MB.
- `firestore.txt`: WAJIB publish ulang. `groupBanner` divalidasi `imgOk`, `groupBannerBorder` dari daftar tetap; yang boleh mengubah tetap founder (rule `f()`).
- Border `rgb` beranimasi (butuh `@property`; browser lama tampil statis), tetap beranimasi di mode hemat.

## Mode hemat
- Lihat `OPTIMASI.md`: hanya blur kaca, refraksi, bayangan blur, dan mask yang dimatikan; semua animasi tetap jalan.
- Cache service worker: `alya-anime-v18-dc`.