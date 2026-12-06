# V50: Responsif penuh semua perangkat

Hanya CSS tambahan, tanpa mengubah logika, tema, atau animasi.

## Yang berubah
- `app/responsive.css` (baru, dimuat paling akhir lewat `app/layout.js`).
- `public/manifest.json`: `orientation` dari `portrait` menjadi `any`. Sebelumnya PWA yang dipasang di tablet, foldable, atau desktop terkunci portrait.

## Isi `responsive.css`
- Semua perangkat: `text-size-adjust` (iOS landscape tidak membesarkan teks), `touch-action:manipulation` (tanpa jeda ketuk ganda), panel tidak bisa bergeser ke samping, anak grid `1fr` boleh menyusut, dialog tidak lebih tinggi dari layar.
- iPhone/iPad: kolom isian minimal 16px agar layar tidak zoom sendiri saat diketuk.
- Layar berponi (landscape): `#app` menghormati `safe-area-inset-left/right`.
- <=340px dan <=299px (layar lipat sempit): padding dirapatkan, label menu bawah disembunyikan di <=299px.
- HP landscape (tinggi <=520px): bar bawah dipadatkan.
- 900-1099px (tablet landscape): isi memakai lebar 920px (sebelumnya 760px).
- >=1100px (sidebar): isi dibatasi `--wide` (1360px) dan diposisikan di tengah; ruang kosong bar bawah pada kotak masuk dihapus.
- >=1700px, >=2200px, >=3000px: `--wide` dan lebar chat (`--cw`) naik bertahap (980 / 1120 / 1280px).
- Layar "Verifikasi Email" (`#verify-gate`) sebelumnya tanpa CSS; sekarang terpusat di semua perangkat.

## Menyesuaikan
Ubah `--wide` dan `--cw` di `app/responsive.css` untuk mengatur lebar maksimum isi dan chat.
