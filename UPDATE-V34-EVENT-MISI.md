# V34: banner Tahun Baru 16:9 (Alya) + hitung mundur asli + Misi Harian

## 1. Banner event (GIF 16:9)
- `public/stream/newyear-banner.gif` (800x450, 24 frame, sekitar 270 KB) dan `newyear-banner-still.png` (untuk "kurangi gerakan" dan halaman login) diganti dengan banner baru dari ilustrasi Alya AI. Nama berkas sama, jadi `gacha/gacha.js` dan `login-preview/login-preview.js` otomatis memakainya.
- Dibuat oleh `tools/make-newyear-banner.py` (butuh Pillow dan ImageMagick `convert`). Ilustrasi sumber: `tools/art/alya-banner-art.jpg`. Ganti ilustrasi atau teks lalu jalankan `python3 tools/make-newyear-banner.py` dari akar proyek. Versi piksel lama disimpan di `tools/make-newyear-banner-pixel.py`.
- Piring kosong di kanan bawah gambar (x 390..780, y 318..408) ditimpa hitung mundur asli (`.gcb-cd` di `gacha/gacha.css`, dibuat oleh `countdown()` di `gacha/gacha.js`): Hari, Jam, Menit, Detik, update tiap detik. Sebelum 1 Januari 2027 00.00 WIB menghitung menuju tahun baru, sesudahnya menuju akhir event (`config/gacha.end`, bawaan 2 Januari 2027), lalu "Event sudah selesai".
- Label lama ("H-33") dan pil gaya piksel dihapus. Gambar tidak lagi `image-rendering: pixelated`. Atribut width/height gambar jadi 800x450.
- Mau dipakai untuk event lain (misalnya ulang tahun komunitas)? Ubah tanggal di `gacha/model.mjs` (`NEW_YEAR`, `EVENT_END_DEFAULT`) dan teks di skrip banner.

## 2. Misi Harian
Kartu "Misi Harian" muncul di tab Stream, tepat di bawah banner Gacha. Reset tiap 00.00 WIB. Hadiah berupa **Fragment**:

| Misi | Syarat | Hadiah |
|---|---|---|
| Ambil hadiah login | Klaim Hadiah Harian hari ini | 3 |
| Nonton 15 menit | `dompet.dw >= 3` hari ini | 5 |
| Baca 3 chapter komik | `dompet.dc >= 6` hari ini | 5 |
| Bonus semua misi | Tiga misi di atas sudah diklaim | 10 |

Total maksimal 23 Fragment per hari, di luar hadiah nonton dan komik yang sudah ada. Syarat dibaca dari dompet Fragment yang sudah dijaga rules, jadi tidak ada pelacak baru yang bisa dicurangi dari browser.

- Berkas baru: `missions/model.mjs` (logika murni), `missions/missions.js` (kartu + transaksi), `missions/missions.css`, `tests/missions.test.mjs`.
- Diubah: `lib/chat.js` (buat dan mulai `createMissions`), `lib/anime.js` (parameter `missionsCard`), `fragments/fragments.js` (ekspos `wallet()`), `app/layout.js`, `lib/alya-community.mjs` (Alya tahu fitur ini), `public/sw.js` (cache v26).
- Klaim = satu transaksi yang menaikkan `fragments/{uid}.earned` dan menulis `missionState/{uid}` = `{a, b, c, z, at}` (nomor hari WIB saat diklaim).

## WAJIB: publish ulang `firestore.txt` (atau `firestore.rules`, isinya sama)
Ada fungsi baru `fgMission(u)` pada aturan `fragments/{u}` dan koleksi baru `missionState`. Tanpa publish, klaim misi ditolak dan muncul toast gagal.

## Catatan jujur
- Tes `tests/missions.test.mjs` (11) lulus, termasuk pencocokan angka rules dengan model. Tes gacha, fragments, level-board, dan "persona muat di URL" milik Alya tetap lulus.
- Beberapa tes lama (`alya-ai`, `security-hardening`, satu tes di `alya-community`) gagal di lingkungan saya karena paket `jose` belum terpasang. Hasilnya sama persis pada salinan asli proyek. Jalankan `npm install` lalu `npm test` di komputermu.
- Rules baru **belum diuji di Firebase Emulator**; alur klaim juga belum dicoba dengan Firebase asli. Kalau publish gagal, kirim pesan galatnya.
- Kartu dan hitung mundur dicek lewat halaman pratinjau statis di Chromium, bukan di aplikasi penuh.
- Misi hanya memakai syarat yang bisa dibuktikan rules (login, nonton, komik). Misi "kirim pesan" atau "tarik gacha" butuh penghitung harian baru di server; belum dibuat.
