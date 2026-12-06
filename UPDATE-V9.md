# Update V9

## Poster / thumbnail kosong
- Alur lama: poster sumber, lalu cari ke detail, lalu Jikan dengan judul yang harus PERSIS sama. Kalau judul punya embel-embel ("Season 2", "Sub Indo"), pencocokan gagal dan poster tetap kosong.
- Sekarang ada langkah cadangan: endpoint baru `/api/anime?r=poster&q=judul` memakai pencocokan kata kunci yang lebih longgar (`matchJikanLoose` di `lib/jikan.mjs`). Hanya dipakai kalau poster masih kosong, jadi poster yang sudah ada tidak pernah diganti.
- Kalau gambar gagal dimuat dari semua sumber, otomatis dicoba sekali lagi lewat langkah cadangan tadi.
- Kalau tetap tidak ada, tampil kotak berinisial judul dengan gradasi warna (bukan lagi tanda ▶ polos).

## Hapus pesan (chat global)
- Tekan lama pesan (klik kanan di komputer), lalu ketuk ikon tong sampah. Muncul pilihan:
  - Hapus untuk semua orang: hanya untuk pemilik pesan dan staf dengan izin hapus.
  - Hapus untuk saya: untuk semua anggota. Pesan hanya disembunyikan di akun dan perangkat ini (disimpan di perangkat, tidak sinkron lintas perangkat).
- Tombol sampah kecil yang muncul saat hover dihapus; semua lewat tekan lama.
- Sematkan tetap lewat tekan lama (ikon pin), perlu izin "Sematkan pesan".

## Sedang mengetik
- Bubble tiga titik bergelombang (gaya iMessage) muncul di bawah chat dengan foto profil pengetiknya.
- Di header, teks di bawah nama komunitas berubah jadi "Budi sedang mengetik…" (2 orang: "A dan B", 3 atau lebih: "3 orang").
- Sinyal dikirim paling sering sekali per 3,5 detik, dihapus saat pesan terkirim, kolom kosong, atau keluar dari kolom.
- **Wajib publish ulang `firestore.txt`** (ada blok baru `match /typing/{u}`). Tanpa itu indikator diam saja, chat tetap normal.
- Animasi mati otomatis bila perangkat memakai "kurangi gerakan".

## Belum teruji
Tes `anime.test.mjs` dan `anime-genre.test.mjs` butuh `npm install` (jsdom, hls.js). Tampilan di perangkat sungguhan belum dicoba.

## Broadcast (Panel founder, tab Broadcast)
- Founder isi judul (maks. 60) dan isi (maks. 300), lihat pratinjau langsung, lalu "Kirim ke semua". Daftar broadcast terkirim bisa dihapus dari tab yang sama.
- Semua anggota yang membuka app, termasuk founder pengirimnya, melihat kartu notifikasi di atas layar: logo app, nama komunitas, label Pengumuman, judul, isi, dan bilah waktu 10 detik. Ketuk untuk menutup. Beberapa broadcast antre satu per satu.
- Kalau tab sedang tidak aktif dan toggle Notifikasi menyala, muncul juga notifikasi browser dengan logo.
- Anggota yang baru membuka app setelah broadcast (maks. 24 jam) tetap melihatnya sekali, hanya yang terbaru.
- Wajib publish ulang `firestore.txt` (blok baru `match /broadcasts/{b}`; hanya founder boleh membuat/menghapus).
- Batas: ini bukan push sungguhan. Anggota yang app/tab-nya tertutup baru melihatnya saat membuka app lagi. Push saat app tertutup butuh Firebase Cloud Messaging dan server, belum ada di proyek ini.

## "Sedang mengetik" di daftar chat
- Baris pratinjau grup di tab Chat berubah jadi "Budi sedang mengetik…" (merah muda) selama ada yang mengetik, lalu kembali ke pesan terakhir. Memakai sinyal yang sama dengan header, tanpa tambahan baca/tulis Firestore.

## Reaksi: tombol + dan emoji bebas
- Di bilah reaksi (tekan lama pesan) ada tombol + di ujung kanan. Isinya: kolom untuk mengetik/menempel emoji dari keyboard HP, "Terakhir dipakai", dan grid emoji (wajah, tangan, hati, hewan, makanan, aktivitas).
- Emoji pilihan yang bukan 6 bawaan ikut muncul di bilah reaksi sebagai pilihan tersorot.
- Bentuk emoji mengikuti perangkat: di iPhone otomatis emoji iPhone, di Android emoji Google. Untuk menampilkan gaya iPhone di semua perangkat butuh aset gambar emoji Apple, yang hak ciptanya milik Apple, jadi tidak disertakan.
- **Publish ulang `firestore.txt`**: aturan reaksi diganti dari 6 emoji tetap menjadi emoji apa saja (maks. 16 karakter, tanpa huruf/angka/tanda < >). Tanpa ini reaksi di luar 6 bawaan ditolak.

## Poster anime (lanjutan) dan beranda anime
- Penyebab poster berinisial yang masih banyak: tiap judul masuk antrean Jikan satu per ~1 detik, dan judul berembel-embel jarang cocok persis. Sekarang poster kosong dicari lebih dulu lewat jalur sendiri: Kitsu (cepat), lalu Jikan longgar, baru antrean genre Jikan. Host gambar Kitsu (`media.kitsu.app`) ditambahkan ke proxy poster.
- Beranda anime (tab Pilihan): tiap bagian bawaan sumber (hot, populer, dst.) dilengkapi dari daftar hot dan terbaru sampai minimal 12 anime, tanpa duplikat; bagian yang sudah lebih dari 12 tidak dipotong. Logikanya di `lib/anime-home.mjs`, dipanggil dari `route=home`.
- Belum teruji dengan sumber asli (tidak ada akses internet saat membuat). Kalau nama bagian di beranda tidak sesuai harapan, kirim tangkapan layarnya.

## Beranda anime geser + tag, dan push ke HP
- Tab Pilihan: tiap bagian sekarang satu baris yang digeser menyamping (tidak menumpuk). Tab lain tetap grid.
- Tag di pojok poster: Ongoing / Finished (dari status sumber), Updated (bagian pembaruan/terbaru), dan jenis seperti Movie/OVA bila ada. Maksimal 2 tag.
- Notifikasi push sungguhan ke HP: lihat **PUSH-SETUP.md** (wajib isi `VAPID_PRIVATE_KEY` di Vercel dan publish ulang rules).