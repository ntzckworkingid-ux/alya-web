# V51: Perbaikan responsif layar lebar (lanjutan V50)

## Penyebab utama
Di sebagian browser (mode desktop/jendela di Android) satuan CSS `vw`, `vh`, `dvh` terbaca sekitar separuh dari ukuran layar sebenarnya (contoh: 1137x444 padahal layar 2275x888). Akibatnya popup profil terpotong, halaman nonton hanya setinggi separuh layar, dan padding/lebar yang memakai `vw` jadi terlalu kecil.

## Perbaikan
- `app/layout.js`: skrip kecil membandingkan ukuran layar sebenarnya (elemen `fixed` 100%) dengan `100vw`/`100dvh`. Bila selisih >3%, ia mengisi `--vw` dan `--dvh` di `<html>`. Bila normal, tidak ada yang berubah.
- Semua CSS (16 file, 123 tempat): `Nvw`, `Nvh`, `Ndvh`, `Nsvh` diganti `calc(var(--vw,1vw)*N)` / `calc(var(--dvh,1dvh)*N)`. Tanpa variabel, hasilnya sama seperti sebelumnya.
- JS (`lib/chat.js`, `music/music.js`, `gacha/reveal.js`, `voice/dock.js`, `komik/js/komik.js`): `innerWidth/innerHeight` diganti ukuran layout viewport.
- `app/responsive.css`:
  - Lebar isi (`--wide`) dan lebar chat (`--cw`) naik halus mengikuti lebar layar.
  - Popup profil di layar >=640px: lebar 450px (sama dengan overlay efek profil dan tampilan HP), scrollbar tipis untuk mouse.
  - Hero Dracin sejajar dengan kolom di bawahnya (margin negatif dari bleed HP dibatalkan di >=900px).
  - Blok Fragment, Gacha, dan Misi di Stream tampil di tengah, tidak menempel kiri.
  - Bar "Pesan disematkan" tidak tembus di samping sidebar saat membuka halaman lain, dan sejajar dengan kolom chat.
