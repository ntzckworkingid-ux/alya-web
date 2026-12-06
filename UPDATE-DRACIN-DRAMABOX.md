# Update: Dracin pindah ke API Dramabox

- `app/api/dracin/route.js`: enam aksi (`home`, `browse`, `feed`, `detail`, `stream`, `search`) ke `api.kyzzz.xyz/api/streaming/dramabox/*`, selalu `locale=in`. Semua parameter divalidasi (drama_id, episode, category_id, position, page).
- `dracin/model.mjs`: parser baru yang longgar (tag, kategori, jumlah episode, jumlah tayang, label Baru), daftar episode dibuat dari nomor episode.
- `dracin/dracin.js`: katalog dimuat dari home + feed top-hits + browse per kategori (menggantikan ratusan pencarian topik), filter Tag dan Kategori terpisah, tag di kartu/detail/pemutar. Stream memakai `drama_id` + nomor episode.
- ID like/komentar: `{drama_id}_{nomor}`. Data Melolo lama di Firestore tidak ikut terbaca.
- Tes diperbarui: `node --test tests/dracin*.test.mjs tests/security-and-dracin.test.mjs`.
- `APIKEY_KYZZZ` tetap dipakai dari environment server.

## Tampilan responsif (HP, tablet, laptop, desktop)
- HP (<700px): layar penuh seperti sebelumnya, ditambah bilah progres tipis di bawah video.
- Tablet/landscape (≥700px): panggung video 9:16 di tengah, ukuran mengikuti tinggi layar, sudut membulat, latar sampul buram. Tombol naik/turun di tepi kanan (perangkat dengan mouse).
- Laptop/desktop (≥1100px): video di kiri; kanan panel info drama (sampul, tag, sinopsis) dan daftar episode yang bisa diklik.
- Keyboard: ↑/↓ ganti episode, ←/→ geser 5 detik, Spasi putar/jeda, M suara, L suka. Bilah progres bisa diklik/digeser.
- Katalog: grid otomatis 2 sampai 6+ kolom mengikuti lebar layar (menggantikan dua kolom tetap). Tombol filter 2x2 di HP, 4 kolom di layar lebih lebar.

## Riwayat nonton & lanjutkan menonton
- Progres disimpan otomatis per episode ke `users/{uid}/dracinProgress` (tiap 8 detik saat diputar, plus saat jeda, selesai, pindah episode, atau tab ditutup). Aturan Firestore yang sudah ada dipakai apa adanya; tidak perlu mengubah `firestore.txt`.
- Beranda katalog: rail **Lanjutkan menonton** (maks. 10 drama, dengan bilah progres) dan tombol **Riwayat** di kepala katalog.
- Halaman **Riwayat nonton**: daftar drama terakhir ditonton, hapus per drama, atau **Hapus semua** (ketuk dua kali).
- Halaman detail: episode yang sudah ditonton diberi tanda ✓, yang setengah jalan diberi garis aksen, dan tombol utama berubah jadi **Lanjutkan Ep N · mm:ss**.
- Memutar episode yang setengah jalan otomatis lanjut dari posisi terakhir. Episode yang sudah selesai membuka episode berikutnya.
- Hanya untuk pengguna yang masuk. `lib/anime-social.js` mendapat fungsi `removeProgress`.