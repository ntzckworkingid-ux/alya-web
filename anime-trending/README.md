# anime-trending (Trending minggu ini di halaman Anime)
Semua kode fitur ini ada di folder ini. Titik sambung ke app hanya sedikit:
- lib/anime.js   : import createTrending, section ditaruh setelah bagian pertama di beranda anime, dan trending.count(a) dipanggil setelah 30 detik menonton
- lib/chat.js    : meneruskan fv, ts, tzOffset ke createAnime
- app/layout.js  : import "../anime-trending/trending.css"
- firestore.txt  : aturan koleksi animeTrend (WAJIB dipublish ke Firestore Rules, kalau tidak bagian ini menampilkan pesan gagal)

Data nyata, bukan karangan: satu dokumen per anime per hari (animeTrend/<id>_<yyyy-mm-dd>).
Penonton = total 7 hari, Hari ini = hari ini, Skor/genre/sinopsis dari sumber anime + Jikan.
Tiap perangkat hanya dihitung sekali per anime per hari. Aturan Firestore membatasi kenaikan +1 per tulis.
Karena penontonnya anggota komunitas sendiri, angkanya kecil di awal (bukan puluhan ribu seperti aplikasi besar).