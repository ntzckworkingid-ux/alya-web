# Update V38: Upload file animasi (GIF / APNG / WebP) di seluruh Panel Founder

Lanjutan V37. Sebelumnya hanya **Panel Founder -> Item** yang menerima file animasi utuh. Sekarang bagian Panel Founder lain juga:

- **Item** (border avatar, efek profil, nameplate, versi diam): sama seperti V37, plus nama file `.gif` / `.webp` / `.apng` yang MIME-nya kosong (umum di file manager Android) kini dikenali dari ekstensinya.
- **Kartu** (gambar karakter gacha): GIF, APNG, dan WebP animasi diunggah apa adanya (animasi utuh). PNG/JPG/WebP diam tetap dikecilkan seperti biasa.
- **Komunitas -> Foto profil grup** dan **Banner grup**: sama (animasi utuh, gambar diam tetap dikecilkan).
- Deteksi animasi dari header file: GIF selalu animasi, APNG lewat chunk `acTL`, WebP animasi lewat flag `VP8X`.
- Batas ukuran client disamakan dengan server: **8 MB** (`ITEM_MAX_MB` di `lib/chat.js` dan `MAX_IMAGE_BYTES` di `lib/server/media.mjs`). Pesan error kini menyebut ukuran file. Kalau butuh lebih besar (mis. APNG 20+ MB), naikkan kedua nilai itu.
- Upload foto profil, banner, chat, dan lainnya milik member TIDAK berubah.
- Arsip `.zip` / `.7z` tidak didukung sebagai upload item (satu file = satu item).

Berkas berubah: `lib/chat.js`, `gacha/gacha.js`, `public/sw.js` (cache `alya-anime-v29-founder-anim`).
