# Custom Nama (animasi)

Edit Profil -> "Custom nama & animasi". Pilih salah satu animasi (gradient mengalir, pelangi, kilau, neon, gelombang huruf, huruf melompat, glitch RGB, api, bintang berkelip), font, warna 1 dan 2, dan glow. Tombol "Pakai warna bawaan role" mengembalikan gaya otomatis role.

Nametag bergambar (Cloud Gold, Sakura Lavender, Cinnamoroll, Pink Lily, Blue Bow) dan pengaturan posisi/ukuran/rotasi sudah dihapus. Data `nameTag` lama (design, offsetX, dst.) tetap aman: diabaikan saat tampil dan diganti saat kamu simpan ulang. `gradient: true` lama otomatis tampil sebagai animasi "flow".

PENTING: publish ulang `firestore.rules` (isi sama dengan firestore.txt). Rules `tagOk()` sekarang hanya menerima field font, color1, color2, anim, glow, tanpa membaca dokumen lain, jadi error permission saat simpan nama hilang.
