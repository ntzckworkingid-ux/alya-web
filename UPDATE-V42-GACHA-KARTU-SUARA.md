# Update V42: Kartu gacha baru + suara saat gacha

## Suara (`gacha/sfx.js`, baru)
Semua suara disintesis lewat WebAudio (gelombang kotak/segitiga + noise), jadi tanpa file audio dan senada dengan adegan piksel.
- Kapsul jatuh: thud + pantulan. Bergetar: tik makin rapat dengan nada naik pelan. Pecah: noise + dentuman rendah.
- Fanfare kartu naik per rarity: N 2 nada, R 3, SR 4, S 5 nada + akor, SS 6 nada + akor + kilau, SSS+ 8 nada + akor + kilau + dengung rendah.
- Kembang api (SS, SSS+) berbunyi letup tiap roket. Kartu terbuka: bunyi balik; kartu BARU / terbaik di 10x: dua nada "ding".
- Tombol **SUARA ON / OFF** di pojok kiri atas layar tarik. Pilihan tersimpan (`localStorage` `gx-mute`).
- Ketuk layar / Lewati: suara adegan langsung dipotong dan lompat ke bunyi pecah + hasil. Tutup layar menghentikan semua suara.
- Izin suara diminta langsung dari ketukan tombol Tarik (iOS/Chrome memblokir suara tanpa ketukan). Mode "kurangi gerak": tetap ada bunyi hasil, tanpa adegan.

## Kartu (`gacha/reveal.js`, `gacha/gacha.css`)
Arah desain: kartu koleksi cetak bergaya piksel, bukan sekadar ganti warna per rarity. Tanpa glow neon, tanpa gradien ungu generik.
- Nomor seri `No.xxx` (stabil dari id kartu) dan **pip rarity** (1 kotak untuk N sampai 6 untuk SSS+).
- Garis scan halus di gambar, pita gerigi di atas nama, bingkai berbeda per rarity: N abu polos, R bingkai ganda, SR+ siku piksel di sudut, S gambar berbingkai emas, SS/SSS+ latar kotak-kotak + bintang piksel berkedip, SSS+ pita foil pelangi bertahap.
- Berlaku sama di hasil tarik, koleksi, dan pratinjau Panel Founder.

## Deploy
Deploy ulang (cache `alya-anime-v33-gacha-sfx`). Tidak ada perubahan rules.
