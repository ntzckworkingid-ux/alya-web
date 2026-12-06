# V24: halaman Info & Update (update fitur, maintenance, informasi)

## WAJIB: publish ulang `firestore.txt`
Koleksi `broadcasts` sekarang boleh punya field `kind` (update | maintenance | info | event) dan `quiet` (boolean).

## Untuk member
- Beranda > bagian **Info & Update** (ada tanda BARU kalau ada yang belum dibaca) dan menu samping > **Info & Update**.
- Halaman berisi riwayat pengumuman (50 terakhir), bisa difilter per jenis: Update, Maintenance, Info, Event.

## Untuk founder (Panel founder > Broadcast)
- Pilih **Jenis**, isi judul dan isi, lalu **Kirim ke semua**: tampil di halaman Info + pop-up + push (seperti broadcast lama).
- Mau mencatat saja tanpa mengganggu? Matikan tombol "Kirim juga sebagai notifikasi broadcast", lalu **Simpan ke halaman Info**.
- Hapus pengumuman: lewat daftar Terkirim atau langsung di halaman Info.

Berkas: `info-page/info.css` (baru), `lib/chat.js`, `app/layout.js`, `firestore.txt`.

## Tampilan dan input langsung (revisi)
- Hero gradasi, filter jenis berikon, timeline per hari dengan tag TERBARU / BARU.
- Halaman Info tampil sama di mode berat dan hemat (di mode hemat hanya blur yang mati).
- Founder bisa membuat pengumuman langsung dari tombol **Buat pengumuman** di halaman Info (form sama dengan Panel founder > Broadcast, fungsi `bcForm`).