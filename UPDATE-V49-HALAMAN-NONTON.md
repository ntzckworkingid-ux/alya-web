# Update V49: halaman nonton mirip referensi
Pemutar penuh selebar layar (HP), info judul dengan poster bulat + "Episode • x ditonton • tanggal", chip Suka/Tidak suka, "<kualitas> Quality", Download, Daftar Episode dengan "Lihat Semua" (buka semua episode) dan chip nomor besar, komentar dengan judul "Komentar (jumlah)", chip urutan Populer/Terbaru (menu), kolom komentar bulat, dan komentar selebar layar dengan banner member di belakang.
Tombol "Kembali ke..." dan kolom cari episode dihapus dari halaman ini (cari lewat "Lihat Semua").
Berkas: lib/anime.js, lib/anime-social.js, anime-ui/watch-yt.css (baru), app/layout.js, public/sw.js.

## V49b
- Nameplate komentar jadi latar penuh kartu. Teks kualitas diperbaiki (sebelumnya tampil [object HTMLSpanElement]). Hanya server OK.ru dipakai, label hanya angka (720p dst), nama server dihapus.
- V49c: di komentar, role + level dipindah ke baris bawah nama dan dikecilkan.

## V49d: pemutar mirip referensi
- Atas: panah kembali, Kbps, cast, PiP, pengaturan (kualitas). Layar penuh: judul, cast, pengaturan, kunci.
- Tengah: sebelumnya, mundur 5 dtk, putar, maju 5 dtk, berikutnya.
- Bawah: bar progres berwarna tema (aksen), waktu "04:18 / 12:04", layar penuh. Layar penuh: suka/tidak suka, kualitas, kecepatan, unduh, kecerahan, isi layar, Eps N, PiP, keluar.
- Penanda opening (kuning) dan ending (merah) di bar progres bila data AniSkip ada; tombol Skip OP kuning saat opening berlangsung.
Berkas: lib/anime.js, lib/anime-icons.js, anime-ui/watch-yt.css, public/sw.js.
