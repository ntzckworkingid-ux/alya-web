# V15: favorit profil, mini player bisa digeser, menu Efek Profil ala Discord

## WAJIB: publish ulang `firestore.txt`
Ada dua perubahan aturan: id efek profil baru (`pfxOk`) dan koleksi baru `users/{uid}/showcase/{s1..s5}`.
Tanpa publish, menyimpan favorit profil dan efek baru ditolak Firestore.

## 1. Favorit profil (`profile-showcase/`)
- Maksimal 5 favorit: Anime, Donghua, Dracin, Komik, Lainnya (film, game, apa saja; judul + gambar opsional).
- Favorit pertama (`s1`) tampil sebagai banner besar 16:9, empat lainnya poster kecil. Tampil di profil siapa pun.
- Atur lewat tombol **Atur** di bagian Favorit pada profilmu, atau Pengaturan > Favorit profil.
  Di editor: ★ jadikan banner, ↑ ↓ ubah urutan, ✕ hapus, + tambah lewat pencarian (memakai API anime/dracin/komik yang sudah ada).
- Ketuk anime/donghua membuka halaman anime; dracin/komik membuka tab-nya.
- `model.mjs` fungsi murni (dites di `tests/showcase.test.mjs`), `showcase.js` tampilan, `showcase.css` gaya.

## 2. Mini player musik bisa digeser (`music/music.js`, `music.css`)
- Geser dengan jari atau mouse ke mana saja di layar. Posisi disimpan dan tetap pas saat layar diputar.
- Pegangan kecil di atas mini player: ketuk dua kali = kembali ke posisi awal. Fokus pegangan lalu tombol panah = geser, Home = reset.
- Ketuk biasa tetap membuka pemutar penuh; setelah menggeser, ketukan tidak ikut terhitung.

## 3. Menu Efek Profil bergaya Discord (`profile-effect/`)
- Buka dari tombol **Efek profil** di profilmu, atau Pengaturan > Efek profil.
- Bottom sheet gelap: kartu pratinjau profil (banner, avatar, nama, bio) dengan efek hidup, nama + deskripsi efek, grid 3 kolom, slider intensitas, tombol **Terapkan**.
  Ketuk kartu pratinjau untuk memutar ulang.
- 9 efek: Crimson Character, Black Hole (lama) + Sakura Eternity, Frost Night, Firefly Garden, Pink Hearts, Ember Rise, Stardust, Neon Rain (baru, kanvas partikel ringan).
  Efek partikel diam otomatis di mode hemat atau saat pengguna meminta gerak dikurangi.
- Menambah efek: tambah satu baris di `registry.js` (dan jenis partikelnya di `particles.js` bila perlu), lalu tambahkan id-nya di `pfxOk` pada `firestore.txt`. Tes memastikan keduanya sinkron.

## Berkas baru
`profile-showcase/{model.mjs,showcase.js,showcase.css}`, `profile-effect/{registry.js,particles.js,picker.js,picker.css}`, `tests/showcase.test.mjs`.
Berkas diubah: `lib/chat.js`, `app/layout.js`, `music/music.js`, `music/music.css`, `firestore.txt`.