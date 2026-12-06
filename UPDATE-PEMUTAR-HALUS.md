# Update pemutar nonton (wayu137)

1. **Next episode di mode miring**: pindah episode (tombol berikutnya/sebelumnya, daftar episode, selesai otomatis) sekarang memakai
   panggung pemutar yang sama (`liveWatch` di `lib/anime.js`), jadi layar penuh + miring tidak terlepas. Episode baru langsung diputar.
2. **Lebih halus**: semua `backdrop-filter: blur` di atas video dihapus (penyebab utama ngelag), kontrol tersembunyi dilepas dari render,
   HLS dikonfigurasi (penyangga lebih panjang, pulih otomatis saat jaringan/media error), `preload=auto`, UI progres tidak digambar saat tersembunyi.
3. **Skip opening pas**: waktu opening/ending diambil dari AniSkip per episode (`/api/anime?r=skip`, cocok lewat MAL id dari Jikan + durasi video).
   Tombol melayang hanya muncul saat opening/ending berlangsung dan lompat tepat ke akhirnya. Tanpa data: dugaan +85 dtk di 5 menit pertama
   (berlabel "Lewati +85 dtk"). Drakor dan IDLIX tidak punya tombol ini.
4. Semua sumber (anime, donghua, drakor, film) memakai halaman detail + pemutar yang sama; tes baru di `tests/anime-watch.test.mjs`.