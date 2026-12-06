# Update V44: halaman sebelum login dirombak ala Discord, warna ikut tema

- File: `login-preview/login-preview.js` dan `login-preview.css` (dipasang lewat `components/Chat.js`, tidak berubah).
- Bar atas dengan tautan (Chat, Stream, Profil, Voice) dan tombol Masuk, judul raksasa "Bayangkan sebuah tempat...", tombol Pasang Aplikasi dan Daftar gratis.
- Jendela aplikasi (daftar channel + chat) menumpuk ke bawah hero, dengan kartu melayang (voice dan event).
- Bagian fitur selang-seling kiri/kanan: Chat, Stream, Profil, Musik dan voice; lalu "Masih banyak lagi", ajakan daftar, dan footer.
- Warna memakai variabel tema (token `--lp-*`): Bawaan terang, Bawaan gelap, Putih polos (hijau), Hitam polos (hijau gelap). Ganti warna hero/footer cukup di blok token paling atas CSS.
- Form login asli (#lf, #le, #lp, #t1, #t2, ...) tidak diubah; hanya dialognya dibuat lebih mirip Discord. Tetap statis tanpa animasi.

## Tambahan: border profil dan efek profil
- Cincin border bawaan di sekeliling avatar profil dihapus (seperti Discord, kosong). Border custom (frame yang dipilih/dibeli) tetap tampil. File: `app/globals.css`, `app/profile-clean.css`, `profile-page/profile-page.css`.
- "Efek profil gagal: Missing or insufficient permissions": simpan efek kini mengecek inventory dulu (selain founder) dan memberi pesan yang jelas. Kalau server tetap menolak, publish ulang `firestore.rules` / `firestore.txt`.
- Aura berputar pink-ungu di belakang border (`.avw::before`) dimatikan, dan bayangan/cincin avatar di profil dihapus. Border custom (gambar) tetap tampil. File: `app/refine.css`.

## Penyebab asli "Missing or insufficient permissions" (efek profil)
Rules hanya mengizinkan desain nametag `none, cloud-gold, sakura-lavender, cinnamoroll-floral`, padahal aplikasi juga menawarkan `pink-lily` dan `blue-bow`. Kalau nametag kamu memakai salah satunya, SEMUA simpan profil (efek, border, bio, dst.) ditolak karena rules memeriksa seluruh dokumen user. Sekarang `pink-lily` dan `blue-bow` diizinkan (gratis untuk member, sama seperti di aplikasi) di `firestore.rules` dan `firestore.txt`. **Publish ulang rules.**

## Rules user lebih toleran (ronde 2)
`firestore.rules` / `firestore.txt`: saat update profil sendiri, kolom yang TIDAK diubah tidak divalidasi ulang (banner/foto/nametag/efek/dll lama dari hosting atau aturan lama tidak lagi memblokir simpan lain), dan daftar kolom hanya diperiksa untuk kolom yang diubah. Create tetap ketat. Publish ulang rules. Pesan galat efek profil kini menyebut field yang dicurigai (banner, foto, nametag) dan mencetak dokumen user ke konsol.

## Profil dengan warna latar kustom + nameplate
- Teks di kartu profil (statistik, bio, tombol, chip) tidak terbaca saat latar profil terang di tema Hitam polos, karena kartu memakai warna solid gelap dengan teks gelap. `pfBgStyle` (lib/chat.js) kini juga mengatur `--chip/--line/--in/--bar/--glass-pop/--bg` transparan sesuai terang/gelapnya latar, jadi selalu kontras di semua tema.
- Nameplate hanya tampil di daftar komunitas dan leaderboard, tidak lagi di chat grup maupun chat pribadi.
