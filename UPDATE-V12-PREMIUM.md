# V12 Premium: nickname, border, role

- Role: pita 3 warna dengan kilap kaca, tepi metalik, dan glow per role (Founder, Owner, Developer, Admin, Member). Role custom ikut dapat kilap/glow, warnanya tetap dari panel.
- Nickname: member yang belum memilih warna sendiri dapat gradasi bergerak sesuai role, plus kilau bintang untuk Founder/Owner/Developer. Pilihan nametag/warna member tetap dihormati.
- Avatar tanpa border: cincin warna role (staf).
- Border bergambar: aura berputar di belakang bingkai, warna sesuai tiap border. Dua border baru: Royal Gold dan Aurora (SVG, tanpa ubah rules).
- Bubble efek: Lubang Hitam, Api, Air (tab Efek di Pengaturan > Bubble chat). Hapus blok "BUBBLE EFEK" di globals.css untuk membuangnya.
- Kembali ke tampilan lama: hapus blok "V12 PREMIUM" di akhir app/globals.css.
- Catatan: warna role bawaan dipaksa lewat CSS (app/globals.css, kelas .rb-founder dst). Hapus baris itu kalau mau warna dari panel founder.
- Mode hemat: tampilan dan animasi sekarang sama dengan mode berat. Yang tetap dipangkas hanya blur kaca (backdrop-filter) dan mask area scroll. Animasi dibuat murah: bubble efek memakai transform saja dan dijeda saat keluar layar; teks gradasi dan kilau pita berjalan ~12 fps; denyut glow border diganti bayangan statis + denyut opacity.

## Anti-lag & efek profil Black Hole
- Mode hemat: animasi yang menggambar ulang teks/klip tiap frame (gradasi nickname, level, kilau dan glitch pita) dimatikan, bentuk statisnya tetap tampil. Animasi berbasis transform/opacity (bubble efek, border, aura, bintang nickname, efek profil) tetap jalan.
- Semua dekorasi beranimasi dijeda otomatis saat keluar layar (IntersectionObserver di lib/chat.js, kelas .fx-off).
- Bubble efek "menyala" sekali saat pesan baru masuk (lubang hitam berputar masuk, api menjulang, air muncul).
- Efek profil Black Hole (Pengaturan > Efek profil): intro muncul berputar + kilatan, loop cakram/bintang tersedot, outro memudar saat profil ditutup (penutupan ditunda ~0,5 dtk).
- WAJIB publish ulang firestore.txt: field profileEffect dan profileEffectOpacity sebelumnya tidak ada di daftar yang diizinkan, jadi efek profil tidak bisa disimpan.