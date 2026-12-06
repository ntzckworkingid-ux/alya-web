# Lanjutan fragment (untuk dilanjut di chat lain)

Sudah jadi: lihat `UPDATE-V25-FRAGMENT-SHOP.md`. Kode di `fragments/`, hook di `lib/chat.js`, `lib/anime.js`, `lib/anime-social.js`, `komik/js/komik.js`.

## Belum diuji / belum dikerjakan
- [ ] Uji sungguhan dengan Firebase: publish rules, lalu cek (a) saldo naik saat nonton 5 menit, (b) baca 1 chapter = +2, (c) beli barang, (d) coba curang lewat console (harus ditolak), (e) harga custom dari panel founder.
- [ ] Rules belum dites dengan Firebase Emulator (`@firebase/rules-unit-testing`). Tes yang ada hanya mencocokkan angka.
- [ ] Border/efek di komentar & leaderboard stream masih memakai profil publik. Ganti ke profil stream (baca `streamProfiles/{uid}`) kalau mau.
- [ ] Efek profil stream saat ini memakai overlay 450x880 yang sama dengan profil publik; cek tampilannya di kartu pendek (overlay bisa menutupi isi kartu).
- [ ] Batas dapat fragment (300 dtk, 2/chapter, cap harian) belum bisa diatur founder; masih konstanta di `fragments/model.mjs` + `firestore.txt`.
- [ ] Barang eksklusif Shop (hanya bisa dibeli, tidak gratis di profil publik). Sekarang semua border/efek tetap gratis di profil publik; Shop hanya membuka pemasangan di Profil Stream.
- [ ] Anti-curang server (route API + Admin SDK) bila fragment bernilai nyata.
- [ ] Tes `npm test` penuh butuh internet (beberapa tes memanggil API luar); hanya `tests/fragments.test.mjs` yang sudah dijalankan.