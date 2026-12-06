# Update: tampilan premium (Beranda, Stream, Dracin)

File baru: `anime-ui/premium.css` (dimuat paling akhir di `app/layout.js`). Hanya gaya, tanpa mengubah logika.
Satu perubahan kecil di `lib/chat.js`: kartu Stream di Beranda diberi kelas `is-stream`, tag `STREAM`, dan dipindah ke urutan pertama.

- **Tag Stream mencolok**: Ongoing (hijau + titik berdenyut), Baru (merah-mawar), Tamat (tinta gelap), jenis (putih). Solid, huruf kapital, di pojok poster, juga di daftar baris dan hasil cari.
- Judul halaman Stream jadi tag merah-mawar berdenyut; ikon Stream di menu bawah selalu berwarna sinyal.
- Beranda: sambutan gelap editorial, kartu Stream selebar baris, kartu lain bernomor.
- Stream: tab segmented, banner dengan tombol tinta, kartu poster dengan bingkai tipis.
- Dracin: pencarian, filter, kartu, chip tontonan dan tag diperhalus.
- Mode terang/gelap dan "kurangi gerak" didukung. Untuk membatalkan, hapus satu baris import `premium.css`.

Warna sinyal diatur di `:root` (`--sig`, `--live`) pada bagian atas `premium.css`.

## Menu bawah (HP, <600px)
Menu bawah tidak lagi 9 ikon berdesakan: 5 menu utama (Beranda, Stream, Dracin, Musik, Chat) + tombol **Lainnya** yang membuka sheet berisi Komik, Status, Komunitas, Timeline. Layar >=600px tetap memakai tata letak lama (semua menu). Daftar menu sekunder: `NAV_MORE` di `lib/chat.js`.

## Profil: poster + pemutar lagu favorit
`music/music.js` (fungsi `profile`) dan `music/music.css`. Tidak ada perubahan Firestore: memakai koleksi `musicFavorites` yang sudah ada.