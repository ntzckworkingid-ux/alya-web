# V17: profil langsung berubah, favorit lewat tombol di halaman detail

## 1. Pilihan profil langsung terlihat
- Profil yang sedang terbuka kini ikut berubah di tempat saat datamu berubah (efek profil, border, nametag, banner, bio, foto). Tidak perlu menutup lalu membuka lagi (`lib/chat.js`: `profile()` + `S.live`).
- Di Pengaturan profil > Profil / Nametag / Border avatar / Efek profil / Banner, ada pratinjau profil menempel di atas halaman. Pilihan yang kamu ganti langsung tampil di pratinjau itu.
- Layar Pengaturan profil punya tombol panah kembali ke profil.

## 2. Favorit lewat tombol di detail
- Editor favorit di profil dan menu Pengaturan > Favorit profil dihapus.
- Anime, donghua, drakor: tombol **Favorit** (dulu "Simpan") di halaman detail. Hasilnya tampil di bagian "Anime favorit" pada profil.
- Dracin dan komik: tombol **Favorit** baru di halaman detail. Hasilnya tampil di bagian "Favorit" pada profil (maks. 5, yang pertama jadi banner besar). Tekan lagi untuk menghapus.
- Bagian Favorit di profil tersembunyi kalau masih kosong.

Aturan Firestore tidak berubah, tidak perlu publish ulang `firestore.txt`.
Berkas diubah: `lib/chat.js`, `lib/anime.js`, `dracin/dracin.js`, `komik/js/komik.js`, `profile-showcase/showcase.js`, `profile-showcase/showcase.css`.