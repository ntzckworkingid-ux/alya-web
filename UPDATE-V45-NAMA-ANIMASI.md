# V45 - Nama animasi, nametag gambar dihapus

- Hapus semua nametag bergambar + slider posisi (public/nametags, CSS, pilihan desain).
- Sisa: custom warna nama, font, glow; tambah 9 animasi nama (kelas `tag-a-*` di app/globals.css, bagian "ANIMASI NAMA").
- firestore.rules: `tagOk()` disederhanakan (tanpa get() stats). Publish ulang rules.
- Animasi dijeda otomatis di luar layar (.fx-off) dan mati bila prefers-reduced-motion.
