# V33: Alya AI di Global Chat (tag @alya, role AI)

Alya sekarang ikut ngobrol di **chat grup Alya Community**, bukan hanya di bagian Chat AI Stream.

## Cara pakai (member)
- Ketik **@alya** atau **@alya ai** lalu pertanyaanmu, contoh: `@alya cara beli border gimana?`. Saran mention menampilkan Alya di paling atas.
- Membalas (reply) pesan Alya juga otomatis memanggilnya lagi, tanpa tag.
- Alya muncul sebagai anggota bernama **Alya** dengan badge role **AI**, foto `public/alya-ai/alya.jpg`, bubble ungu-tosca. Balasannya mengutip pesanmu.
- Alya juga ada di halaman **Komunitas** (baris paling atas, tombol **Tanya** membuka chat dengan `@alya ` terisi).
- Jeda 5 detik antar pertanyaan per orang; selama menjawab, header menampilkan "Alya sedang mengetik…".

## Yang Alya tahu
Seluruh halaman Alya Community: Beranda, Stream, Dracin, Musik, Komik, Chat (termasuk bot `.dl` / `.amfind`), Status, Komunitas, Timeline, Voice, Profil, Fragment/Shop/Gacha, Leaderboard dan Level, Info & Update, serta Role dan Founder.
Daftarnya ada di `PAGES` pada `lib/alya-community.mjs`. Yang dikirim ke AI hanya indeks ringkas semua halaman + maksimal 3 rincian yang cocok dengan kata kunci pesan (agar URL API tetap muat). Fitur baru? Tambah satu entri di `PAGES` (info 1-2 kalimat, tanpa tanda kutip ganda, hanya fakta yang benar). Alya dilarang mengarang fitur di luar daftar.

## Cara kerja
- Klien (`lib/chat.js`): setelah pesanmu terkirim dan mengandung tag, `POST /api/alya-ai` dengan `{message, mode:"community", from, history}`. Riwayat percakapan Alya disimpan di memori tab (8 pesan terakhir).
- Server (`app/api/alya-ai/route.js`): `mode:"community"` memakai persona dari `communityPersonas()` (persona Alya + buku fakta + indeks halaman). Tanpa mode tersebut, chat Stream tidak berubah. Apikey tetap hanya di env `APIKEY_KYZZZ`.
- Balasan disimpan sebagai pesan `type:"ai"` di koleksi `messages` (tidak menambah hitungan pesan/level pengirim).
- Matikan fitur: `bot.alyaAi.enabled:false` di `lib/setting.js`. Role AI (`defaultRoles.ai`) bisa diubah warnanya di file yang sama.
- Kalau ada anggota sungguhan bernama/username **alya**, `@alya` polos tetap milik anggota itu; Alya AI dipanggil dengan `@alya ai`.

## WAJIB: publish ulang `firestore.txt` (atau `firestore.rules`)
Ada fungsi baru `aiOk()` dan `type 'ai'` diizinkan di `messages`. Tanpa publish, balasan Alya ditolak dan muncul toast gagal.

## Batasan yang perlu diketahui
- Balasan Alya ditulis oleh browser orang yang memanggilnya (proyek ini belum memakai Firebase Admin). Rules membatasi bentuk pesannya (nama harus "Alya", teks maks. 700, field terbatas), tetapi tidak bisa membuktikan teksnya benar-benar dari server. Untuk keamanan penuh, pindahkan penulisan ke server dengan Firebase Admin.
- Prompt komunitas: aturan "jawab nyambung, jangan mengaku sibuk" + contoh jawaban ada di depan, referensi halaman di belakang; balasan cadangan komunitas (`COMMUNITY_FALLBACKS`) menanyakan maksud pesan.
- Batas server: 12 permintaan per menit per IP (limiter route yang sudah ada).

## File
Baru: `lib/alya-community.mjs`, `tests/alya-community.test.mjs`, `UPDATE-V33-ALYA-CHAT.md`.
Diubah: `lib/chat.js`, `lib/setting.js`, `app/api/alya-ai/route.js`, `alya-ai/alya-ai.css`, `firestore.txt`, `firestore.rules`.
