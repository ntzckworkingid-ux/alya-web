# POINT: Gacha Kartu + Item, Tiket, Koin (V27)

## Yang berubah dari versi sebelumnya
- **Klik GIF banner = gacha layar penuh** (`gacha/gacha.js` `openPage`): header saldo (tiket, koin, fragment), GIF besar, 4 tab: **Kartu, Item, Koleksi, Tiket & Koin**. Tombol Tarik 1x/10x di banner Stream tetap ada.
- **Pakai tiket**: 1 tarikan = 1 tiket (10x = 10 tiket). Tiket dibeli dengan Fragment (bawaan 30 fragment/tiket) atau ditukar dari koin.
- **Kartu menghasilkan koin**: tiap kartu yang dimiliki (kembar dihitung) menghasilkan koin per hari sesuai rarity. Koin menumpuk maksimal 2 hari, diklaim manual, lalu **ditukar jadi tiket** (bawaan 500 koin/tiket, maksimal 10 tiket/hari WIB).
- **Gacha item**: hadiahnya border / efek profil dari Shop yang dipilih founder + rarity-nya. Item baru langsung masuk inventory (muncul di Shop sebagai dimiliki), item kembar jadi koin.
- **Panel Founder -> Kartu** sekarang berisi: tambah kartu, **ekonomi** (harga tiket, koin per tiket, batas tukar per hari, hari penumpukan, batas aman per jam, **pendapatan koin per hari per rarity**, koin item kembar, tanggal akhir event), **pool item** + rarity, katalog, uji animasi. Tombol "Kembalikan ke bawaan".

## Angka bawaan (semua bisa diubah founder)
Tiket 30 fragment. 500 koin = 1 tiket. Tukar maks 10/hari. Pendapatan koin/hari per kartu: N 5, R 10, SR 25, S 60, SS 150, SSS+ 400. Item kembar: 10, 25, 60, 150, 400, 1000. Dengan angka ini rata-rata 1 kartu butuh sekitar 24 hari untuk "balik modal" 1 tiket, jadi tidak ada putaran uang tak terbatas. **Kalau founder menaikkan pendapatan atau menurunkan koin per tiket, hitung ulang**; tes `tests/gacha.test.mjs` hanya menjaga angka bawaan.

## Deploy
1. Publish ulang `firestore.txt` (blok Gacha ditulis ulang, `config/gacha` lebih lengkap, rule inventory dapat jalur `src:'gacha'`).
2. Deploy. Founder: Panel Founder -> Kartu -> tambah karakter, atur ekonomi, pilih pool item.
3. Data gacha versi V26 (kalau sempat dipakai) tidak kompatibel dengan saldo tiket: dokumen `gachaState` lama tanpa `tk/co/ct` perlu dihapus.

## File
Baru/ditulis ulang: `gacha/model.mjs`, `gacha/gacha.js`, `gacha/reveal.js`, `gacha/gacha.css`, `tests/gacha.test.mjs`.
Diubah: `fragments/fragments.js` (`owns`), `lib/chat.js` (kirim `fv`), `firestore.txt`.

## Catatan jujur
- Tes jalan: `tests/gacha.test.mjs` 17 lulus (peluang, pity, ekonomi tiket/koin, tukar harian, item kembar, rules vs model). Alur beli tiket, klaim, tukar, gacha kartu, gacha item, dan layar penuh diuji di browser dengan **Firestore tiruan**, belum dengan Firebase asli. **Rules baru belum diuji di Emulator**; kalau gagal dipublish, kirim pesan galatnya.
- **Anti-curang lemah**: acak dan jumlah pendapatan dihitung di klien. Rules membatasi: tiket hanya naik dengan memotong Fragment/koin sesuai kurs, tarikan memotong 1 tiket, klaim koin dibatasi `batas aman per jam`, jeda 2 detik, batas tukar harian. Rules tidak bisa membuktikan hasilnya acak atau jumlah klaim sama persis dengan kartu yang dimiliki. Cukup untuk koleksi kosmetik; kalau tiket/koin bernilai nyata, pindahkan ke route server.
- Kartu yang baru ditarik ikut menghasilkan koin untuk periode sejak klaim terakhir (maks 2 hari). Pity hanya berlaku di gacha kartu, tidak di gacha item.
- Konfirmasi 10x dihapus (tiket, bukan fragment langsung); pembelian tiket tanpa konfirmasi.

## Belum dikerjakan
- [ ] Uji Firebase asli + Emulator
- [ ] Pity untuk gacha item
- [ ] Pamer kartu di Profil Stream / leaderboard koleksi
- [ ] Suara efek