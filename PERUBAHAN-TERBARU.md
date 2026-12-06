# Perubahan border dan Firebase

- Cat Heart scale 1.38 (sebelumnya 1.8)
- Devil Pumpkin scale 1.48 (sebelumnya 1.8)
- Akatsuki Raven scale 1.42 (sebelumnya 1.8)
- Firebase web config di `lib/setting.js` diubah sesuai konfigurasi yang diberikan.

Scale ditentukan berdasarkan lebar lubang transparan gambar, agar avatar lebih penuh di dalam bingkai. Glow dan animasi tidak diubah. Jika belum pas di perangkat tertentu, sesuaikan `scale` di `frames/*-setting.js`.

PENTING: Firebase web API key bukan rahasia. Keamanan data tetap bergantung pada Firestore Rules, App Check, dan otorisasi backend. Konfigurasi baru tidak otomatis memigrasikan data dari proyek Firebase sebelumnya.

# Sekali lihat, caption, dan reaksi gaya WhatsApp

- Kirim foto/video: pratinjau layar penuh, kolom keterangan di bawah, tombol bulat "1" (sekali lihat) di dalam kolom, tombol kirim di kanan. Keterangan tetap bisa diisi walau sekali lihat; tampil di bawah foto saat dibuka.
- Foto/video sekali lihat: dibuka layar penuh latar hitam, tanpa tombol Simpan, ada keterangan di bawah. Ketuk layar = sembunyikan/tampilkan bilah, geser ke bawah = tutup. Setelah ditutup tidak bisa dibuka lagi (dicatat di Firestore dan di perangkat).
- Perbaikan: foto sekali lihat sekarang dibuka dulu, baru dicatat. Dulu kalau pencatatan ke Firestore gagal (misalnya rules belum dipublish ulang), foto tidak terbuka sama sekali.
- Reaksi: satu akun satu reaksi (👍 ❤️ 😂 😮 😢 🙏). Memilih emoji lain mengganti, memilih yang sama menghapus. Di bawah bubble tampil satu pil kecil (maks. 3 emoji + jumlah); ketuk untuk melihat siapa saja yang bereaksi, dengan tab per emoji. Ketuk baris "Kamu" untuk menghapus reaksimu.
- firestore.txt: reaksi dibatasi ke 6 emoji di atas. Publish ulang rules di Firebase.

# Tekan lama, reaksi, dan sematkan pesan

- Tekan lama sebuah pesan (klik kanan di komputer): pesan disorot, bilah reaksi (👍 ❤️ 😂 😮 😢 🙏) muncul di atas pesan, dan bilah aksi muncul di atas layar: Balas, Salin, Sematkan, Hapus. Ketuk di luar untuk membatalkan.
- Sematkan: pesan tampil di pita "Pesan disematkan" di bawah header (maksimal 3). Ketuk pita untuk lompat ke pesan, ketuk lagi untuk pindah ke sematan berikutnya. Untuk melepas, tekan lama pesannya lalu pilih ikon pin lagi.
- Izin baru "Sematkan pesan" (founder otomatis). Role owner/developer yang sudah ada perlu dicentang manual di panel founder, Role.
- firestore.txt: tambah koleksi `pins`. Publish ulang rules.

# Bot welcome dan goodbye

- Bot otomatis gaya Discord ("Alya Bot", label BOT). Saat member baru daftar, bot kirim sambutan (menggantikan pesan "bergabung ke chat"). Saat member diblokir, bot kirim pesan perpisahan.
- Atur di `lib/setting.js`, bagian `bot`: nama, ikon, `enabled`, dan daftar templat `welcome` / `goodbye` (dipilih acak). Placeholder: {nama}, {n}, {komunitas}.
- firestore.txt: pesan bot dikunci. Sambutan hanya bisa dibuat member baru dalam 2 menit sejak bergabung, perpisahan hanya founder/staf blokir, jadi member tidak bisa memalsukan pesan bot. Publish ulang rules.

# Kartu sambutan 16:9

- Sambutan dan perpisahan bot tampil sebagai kartu gambar 16:9: latar custom, foto profil member di tengah, judul WELCOME/GOODBYE, nama member, lalu caption bot di bawahnya.
- Kartu digambar langsung di layar (tidak disimpan sebagai gambar), jadi foto profil selalu yang terbaru dan tidak memakan kuota.
- Atur di `lib/setting.js`, bagian `bot`: `card`, `welcomeBg`, `goodbyeBg`, `welcomeTitle`, `goodbyeTitle`. Taruh gambar latar di `public/bot/`.

# Dua founder

- Maksimal 2 founder: founder utama (`config/community.founderUid`) dan founder kedua (`config/community.founderUids`). Keduanya punya akses panel lengkap.
- Cara menambah: founder utama buka Panel, tab Anggota, tekan "Jadikan founder" pada akun yang dimaksud. "Cabut founder" untuk menghapus. Hanya founder utama yang melihat tombol ini; founder kedua tidak bisa mengubah daftar founder.
- firestore.txt: fungsi `f()` kini mengenali kedua founder; perubahan `founderUid`/`founderUids` hanya boleh oleh founder utama. Publish ulang rules.

# Tag @all dan @username
- Ketik `@` untuk saran: baris "Semua anggota (@all)" di atas, lalu anggota. `@semua` juga dikenali.
- Tag tampil ungu. `@username` bisa diklik (buka profil), `@all` tidak melakukan apa-apa.
- Notifikasi: tab terbuka = toast + getar; tab tidak aktif = notifikasi browser (toggle Notifikasi harus menyala).
- `all`, `semua`, `everyone`, `here` masuk `reservedUsernames`.

# Hosting file pindah ke Supabase Storage
- `upload:{url, key, bucket}` di `lib/setting.js`. Langkah di `SUPABASE-SETUP.md`.
- `firestore.txt` hanya menerima URL dari project Supabase yang tertulis di rules (Cloudinary lama tetap diterima).

# Status / story 24 jam
- Tombol di menu garis tiga (kiri atas), bagian "Status": tombol "Tambah" dan daftar anggota yang punya status aktif.
- Buat status: tab Teks (font dari daftar `fonts`, 12 latar gradasi + 2 warna bebas, warna teks, ukuran A-/A/A+) atau tab Foto / Video dengan keterangan berfont pilihan. Video butuh Supabase (`upload`), maksimal `videoMax` MB.
- Foto profil di chat yang punya status aktif diberi cincin ungu (abu-abu kalau sudah dilihat). Diketuk langsung membuka status layar penuh, bukan profil. Profil tetap bisa dibuka dari kepala penampil status.
- Penampil: bilah progres, ketuk kiri/kanan = sebelumnya/berikutnya, tahan = jeda, geser ke bawah = tutup, lanjut otomatis ke status anggota berikutnya. Pemilik, founder, dan staf hapus bisa menghapus.
- Maksimal 10 status aktif per akun. Status hilang dari tampilan setelah 24 jam (dokumennya tetap di Firestore sampai dihapus, atau aktifkan TTL di Firebase pada field `t`).
- Status "sudah dilihat" disimpan di perangkat (localStorage), bukan di server.
- firestore.txt: koleksi baru `stories`. Publish ulang rules.