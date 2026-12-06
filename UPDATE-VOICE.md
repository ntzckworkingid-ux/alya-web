# Update: Voice & Nobar (menu "Voice", menggantikan placeholder "Panggilan")

Menu: **Lainnya → Voice**, atau kartu "Voice" di Beranda.

## Fitur
- Tata letak ala Discord: daftar saluran suara + anggota yang sedang di dalamnya, panel pengguna di bawah (mic / keluar), panggung, kisi anggota dengan cincin hijau saat bicara, bar kontrol bulat (mic, tulikan, layar, nobar, keluar). HP: daftar saluran dan ruang bergantian.
- 4 saluran (ubah di `lib/setting.js` → `voice.channels`), maks. 6 orang per saluran (`voice.max`).
- Mic, tulikan (deafen), indikator bicara, status "LIVE" saat berbagi layar.
- **Nobar**: pilih tontonan langsung dari katalog Stream (anime, donghua, drakor): cari judul → pilih episode → server video dipilih otomatis. Tidak ada kolom tautan. Semua orang memutar, jeda, dan loncat bersamaan; posisi dikoreksi otomatis bila melenceng >1,4 detik. Siapa pun di saluran bisa mengontrol.
- **Bagikan layar** (browser desktop): tampil di tab panggung semua orang.
- Founder bisa mengeluarkan anggota dari saluran.

## Cara kerja
Suara lewat WebRTC langsung antar peserta (mesh). Firestore hanya untuk sinyal dan status:
`voice/{saluran}/members/{uid}` (kehadiran + detak jantung 20 dtk), `signals/*` (offer/answer/ICE, dihapus penerima), `watch/state` (status nobar).
Mikrofon hanya aktif setelah masuk saluran dan berhenti saat keluar, pindah halaman, atau menutup tab.

## Yang harus kamu lakukan
1. **Tempel ulang `firestore.txt` ke Firebase Console → Firestore → Rules → Publish.** Tanpa ini voice ditolak (permission-denied).
2. **Deploy ulang** supaya `Permissions-Policy` terbaru aktif (mikrofon sebelumnya diblokir total: `microphone=()`, sekarang `microphone=(self)`).
3. **TURN (sangat disarankan):** hanya dengan STUN, sebagian jaringan seluler/CGNAT tidak bisa tersambung. Isi env `NEXT_PUBLIC_TURN_URL` (boleh beberapa, pisah koma, mis. `turn:host:3478,turns:host:443?transport=tcp`), `NEXT_PUBLIC_TURN_USERNAME`, `NEXT_PUBLIC_TURN_CREDENTIAL`. Layanan TURN gratis/berbayar: Metered, Cloudflare Calls TURN, atau coturn sendiri.
4. Harus HTTPS (Vercel sudah). Di HP, izinkan mikrofon saat browser bertanya.

## Batas yang jujur
- **Belum diuji dengan banyak perangkat sungguhan.** Dikerjakan tanpa browser/jaringan: logika (sinkron nobar, urutan inisiasi, validasi sinyal, validasi tautan) diuji 10 tes; WebRTC, Firestore rules, dan tampilan belum dijalankan. Uji pertama sebaiknya 2–3 HP/laptop di saluran yang sama.
- Mesh: tiap peserta mengirim ke semua peserta lain, jadi >6 orang akan berat. Untuk komunitas besar perlu SFU (LiveKit dll.).
- Nobar hanya untuk server berkas langsung (mp4 / HLS) dari katalog. Episode yang hanya punya pemutar embed tidak bisa disinkronkan (aplikasi memberi tahu); untuk itu pakai Bagikan layar (desktop). Server video harus mengizinkan CORS untuk HLS. Dracin belum ada di pemilih nobar.
- Berbagi layar tidak ada di Chrome Android / iOS.
- Pindah ke halaman lain (Chat dll.) **tidak** keluar dari voice lagi: muncul ikon voice melayang yang bisa diseret. Menutup tab / refresh tetap keluar. Mic tetap aktif selama ikon tampil.
- Rules tidak memeriksa batas 6 orang di sisi server (hanya klien); orang iseng bisa memaksa lebih.

## Pemilih nobar (tanpa URL)
Kode: `voice/picker.js` (tampilan), `voice/model.mjs` (`searchItems`, `episodeChoices`, `pickMedia`, `watchMedia`). Memakai endpoint yang sama dengan menu Stream (`/api/anime?r=search|ongoing|episodes|stream`). `firestore.txt` tidak berubah: dokumen `watch/state` tetap menyimpan `url` https hasil pilihan server, jadi tidak perlu publish ulang rules.
Catatan: perbaikan CSS `:where(.vc) button` supaya gaya tombol voice (tab, bar kontrol, tombol form) tidak tertimpa.

## Ikon voice melayang
`voice/dock.js`. Tampil hanya saat masih di saluran tapi halaman Voice tidak terbuka. Seret ke mana saja (menempel ke tepi kiri/kanan, posisi diingat di perangkat). Ketuk untuk panel: mic, Buka Voice, Keluar. Ring hijau = ada yang bicara, ikon mic coret = kamu bisu. Video nobar tetap diputar di latar saat pindah halaman.