# UPDATE V54 — Arena Game (Gaya Discord), Donasi Saweria & Discord Webhook, Perbaikan Audio/Suara, Validasi `@gmail.com`, dan Optimasi UI Register

Dokumen ini merupakan laporan lengkap implementasi fitur baru, perbaikan bug audio, pengetatan pendaftaran anti-spam SMTP, dan optimasi performa frontend berdasarkan masukan serta laporan pengguna komunitas.

---

## Ringkasan Perubahan Utama

1. **Arena Game bergaya Aktivitas Discord (`Game`)** — 6 game interaktif lengkap dengan mode **Solo instan** dan **Multiplayer Room real-time** via Firestore:
   - **UNO Kartu** (Solo vs Bot + Multiplayer Room)
   - **Catur (Chess)** (Aturan penuh, AI Bot 2 level, + Duel 1v1 Multiplayer Room)
   - **Tebak Kata** (Solo + Multiplayer Room)
   - **Tebak Gambar** (Kanvas gambar live Multiplayer + mode Sketsa Solo)
   - **Street Underground Racing** (Balap jalanan malam bergaya NFSU2 versi web super ringan — **0 MB unduhan**, tanpa download 1GB+, lengkap dengan Garasi Mobil, NOS/Nitro, kontrol keyboard & sentuh, Multiplayer Room, dan Leaderboard global)
   - **Cek Khodam** (Deterministik per nama + mode acak, 46+ khodam & 5 tingkat kelangkaan, tombol bagikan ke Chat Global, serta perintah bot `.khodam <nama>` di chat)
2. **Donasi Saweria + Discord Webhook + Live Web Notification (`Donasi`)** — Notifikasi donasi melayang real-time di seluruh web (dengan efek suara lonceng + pembacaan suara TTS Bahasa Indonesia opsional), penerusan Embed otomatis ke Discord Webhook, papan Top Supporter, dan panel pengaturan/tes khusus Founder.
3. **Perbaikan Masalah "Ga Ada Suara" (Voice Chat & SFX)** — Memperbaiki penyebab utama audio WebRTC hilang di HP/Safari/Android WebView, menambah tombol **Tes Suara**, banner 1-ketuk saat autoplay diblokir browser, serta mesin efek suara terpadu berbasis Web Audio API yang otomatis terbuka pada interaksi pertama pengguna.
4. **Verifikasi Pendaftaran Khusus `@gmail.com` (Anti-Spam SMTP)** — Membatasi pendaftaran akun baru hanya untuk alamat `@gmail.com` asli (menolak domain temp-mail/non-Gmail, alias `+`, dan titik ganda) baik di sisi klien maupun server.
5. **Optimasi Performa UI Login & Register** — Menghilangkan sumber lag utama pada layar pendaftaran (filter SVG displacement aktif, tumpukan blur berat, pemuatan 42 font dekoratif sebelum login, dan gambar pratinjau yang tidak lazy-load).

---

## 1. Arena Game Gaya Discord (`games/`)

### Daftar File Baru & Diperbarui
- `games/model.mjs` — Logika murni (tanpa DOM, teruji otomatis) untuk seluruh mesin game.
- `games/games.js` — Antarmuka Arena Game, lobi room multiplayer real-time, kanvas balap 60fps & kanvas gambar interaktif.
- `games/games.css` — Gaya responsif (desktop & mobile) untuk kartu UNO, papan catur, kanvas gambar, balap neon malam, dan kartu hasil Cek Khodam.
- `games/sfx.js` — Mesin Web Audio API sintetis ringan (tanpa file MP3 besar) untuk efek suara game, voice, dan donasi.
- `lib/bot-cmd.mjs` — Menambahkan perintah `.khodam <nama>` / `.cekkhodam` ke Chat Global beserta saran ketikan otomatis.
- `lib/chat.js` — Menambahkan rute navigasi `Game` di menu, pintasan Beranda (`Arena Game`), dan integrasi kirim hasil ke Chat Global.

### Detail Fitur Setiap Game
| Game | Mode Main | Fitur Utama |
|---|---|---|
| **UNO Kartu** | Solo vs Bot & Multiplayer Room | Dek 108 kartu standar, kartu aksi (`Skip`, `Reverse`, `+2`, `+4`, `Wild`), pemilih warna Wild, tombol teriak `UNO!`, dan giliran Bot otomatis. |
| **Catur (Chess)** | Solo vs AI Bot & Duel 1v1 Room | Validasi langkah legal penuh (termasuk rokade, *en passant*, promosi pion ke Ratu, deteksi skak, skakmat, dan remis/stalemate), AI Bot *minimax alpha-beta* (Mudah & Menengah), riwayat notasi, dan daftar bidak tertangkap. |
| **Tebak Kata** | Solo & Multiplayer Room | 36 kosakata kurasi (Anime, Kuliner Nusantara, Otomotif, Game, Budaya), petunjuk bertingkat, keyboard layar + keyboard fisik, skor beruntun, dan room tebak-tebakan bersama teman. |
| **Tebak Gambar** | Kanvas Multiplayer & Sketsa Solo | Kanvas gambar multi-warna, kuas variabel, *undo/clear*, sinkronisasi goresan live ke seluruh peserta room, kolom tebak cepat dengan normalisasi teks otomatis, serta 12 sketsa otomatis untuk mode Solo. |
| **Street Underground Racing** | Solo Time Trial & Multiplayer Room | Terinspirasi balap jalanan malam ala NFSU2, berjalan instan langsung di browser **tanpa unduh aset 1GB+**. Memiliki 5 mobil tuner (Skyline, RX-7, Supra, Civic, Evo), sistem **NOS / Nitro**, lalu lintas malam dinamis, kontrol `←/→/Space` dan tombol sentuh HP, balap live di room multiplayer, serta **Leaderboard Global** (`raceScores`). |
| **Cek Khodam** | Instan & Perintah Chat `.khodam` | 46+ khodam unik dengan 5 tingkat kelangkaan (*Biasa, Langka, Epik, Mistik, Legendaris*), elemen, tingkat aura, kecocokan, mode deterministik per nama & mode acak, tombol langsung **Bagikan ke Global Chat**, serta perintah `.khodam <nama>` di chat. |

---

## 2. Donasi Saweria, Discord Webhook & Notifikasi Live di Web

### Daftar File Baru & Diperbarui
- `lib/server/donation-store.mjs` — Normalisasi payload webhook Saweria, verifikasi tanda tangan HMAC-SHA256 / token statis, deduplikasi transaksi, penyimpanan feed, pub/sub SSE real-time, dan penerus Discord Webhook berkeamanan ketat.
- `app/api/donation/webhook/route.js` — Endpoint `POST /api/donation/webhook` untuk menerima notifikasi langsung dari Saweria dengan rate-limit, batas body 16KB, perlindungan *prototype pollution*, dan penerusan Embed ke Discord.
- `app/api/donation/feed/route.js` — Endpoint `GET /api/donation/feed` (JSON feed atau `?stream=1` Server-Sent Events live) dan `POST /api/donation/feed` (uji broadcast donasi terautentikasi Firebase Auth).
- `donation/donation.js` & `donation/donation.css` — Halaman **Donasi** (tombol Saweria, daftar donasi terbaru, Top Supporter, panel setup & tes Founder) serta **Banner Notifikasi Live Melayang** (`dn-alert`) yang aktif di seluruh halaman setelah pengguna login.
- `.env.example` — Menambahkan dokumentasi variabel lingkungan baru.

### Pengaturan Environment Variables (Server)
Tambahkan variabel berikut di `.env.local` atau dashboard deployment (Vercel/Cloud Run):

```env
# URL halaman Saweria publik (opsional; bisa juga diatur dari halaman Donasi oleh Founder)
NEXT_PUBLIC_SAWERIA_URL=https://saweria.co/nama_akun_kamu

# Stream Key / Webhook Secret dari Saweria untuk verifikasi signature HMAC-SHA256
SAWERIA_WEBHOOK_SECRET=

# Token alternatif header (X-Donation-Token / Bearer) untuk pengujian atau webhook kustom
DONATION_WEBHOOK_TOKEN=

# Discord Webhook URL untuk meneruskan notifikasi donasi sebagai Embed ke channel Discord
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/ID_CHANNEL/TOKEN_WEBHOOK
```

### Cara Menghubungkan Saweria ke Web & Discord
1. Buka dashboard Saweria -> menu **Integration / Webhook**.
2. Isi **Webhook URL** dengan: `https://<domain-web-kamu>/api/donation/webhook`.
3. Salin **Stream Key / Webhook Secret** Saweria ke variabel `SAWERIA_WEBHOOK_SECRET` di server.
4. (Opsional) Buat Webhook di server Discord (Channel Settings -> Integrations -> Webhooks) lalu pasang URL-nya ke `DISCORD_WEBHOOK_URL`.
5. Saat ada donasi masuk:
   - Seluruh pengguna web yang sedang online langsung melihat **banner live alert** bergaya Saweria lengkap dengan efek lonceng dan pembacaan suara (TTS Indonesia yang bisa dinyalakan/dimatikan per pengguna).
   - Pesan Embed otomatis terkirim ke channel Discord yang terhubung.

---

## 3. Perbaikan Bug "Ga Ada Suara" (Voice Chat & Audio Web)

### Akar Masalah yang Ditemukan
1. Di `voice/voice.js`, elemen wadah `<audio>` remote dibuat dengan atribut `hidden: true`. Sementara di `app/globals.css`, aturan `[hidden] { display: none !important }` menyembunyikan penuh elemen `<audio>`, yang menyebabkan iOS Safari dan beberapa Android Chrome WebView menonaktifkan/membisukan output audio WebRTC.
2. `AudioContext` sebelumnya dibuat secara tertunda di luar *user gesture* sehingga browser memblokir pemutaran suara tanpa peringatan ke pengguna.
3. Penolakan `p.audio.play()` akibat kebijakan autoplay browser sebelumnya ditelan diam-diam (`.catch(() => {})`), sehingga pengguna mengira fitur tidak bersuara padahal hanya butuh 1 ketukan untuk membuka kunci audio.
4. Pengiriman track mikrofon sebelumnya memakai transceiver kosong + `replaceTrack`, yang di beberapa perangkat mobile gagal menegosiasikan audio dengan mulus.

### Solusi yang Diterapkan
- **`voice/voice.js` & `voice/voice.css`**:
  - Menghapus `hidden: true` dari `.vc-audio` dan memindahkannya secara aman ke luar layar (`left: -9999px; width: 1px; height: 1px; opacity: 0; pointer-events: none`) agar mesin audio browser tetap aktif penuh.
  - Memanggil `unlockAudio()` dan membuka kunci seluruh elemen `<audio>` secara sinkron di dalam event klik `join()` sebelum `await` pertama.
  - Menggunakan `pc.addTrack(micTrack, s.mic)` secara langsung saat mikrofon tersedia, menambah `iceCandidatePoolSize: 4`, dan memicu ICE restart otomatis saat koneksi `failed` maupun `disconnected` berkepanjangan (>3,5 detik).
  - Menambahkan deteksi `audioBlocked` dengan banner interaktif **"Suara diblokir browser — Ketuk di sini untuk aktifkan suara"** serta tombol **"Tes Suara"** di dock Voice agar pengguna dapat memastikan speaker berfungsi seketika.
- **`games/sfx.js`**:
  - Mesin efek suara Web Audio API global dengan *auto-unlock* pada interaksi sentuh/klik/ketik pertama, tombol mute/unmute tersimpan di `localStorage`, nada masuk/keluar Voice, efek kartu/langkah game, suara mesin/NOS balapan, dan lonceng + TTS notifikasi donasi.

---

## 4. Pembatasan Email Pendaftaran Khusus `@gmail.com` & Optimasi UI Register

### Pembatasan `@gmail.com` (Anti-Spam SMTP)
- **Server (`lib/server/waf.mjs` & `app/api/auth/guard/route.js`)**:
  - Menambahkan fungsi `checkAllowedSignupEmail(email)` yang dipanggil pada aksi `check-signup`.
  - Hanya menerima domain persis `@gmail.com`, menolak domain sementara/non-Gmail, menolak alias bertanda `+` (seperti `user+spam1@gmail.com`), dan menolak titik ganda (`..`).
  - Endpoint `GET /api/auth/guard` juga melaporkan flag `gmailOnly: true`.
- **Klien (`components/Chat.js` & `lib/chat.js`)**:
  - Menambahkan placeholder `nama@gmail.com` serta petunjuk validasi langsung (`#le-hint`, `#lp-hint`) saat tab **Daftar** aktif.
  - Memblokir pengiriman formulir daftar sebelum menyentuh Firebase Auth jika email bukan `@gmail.com` yang valid sehingga kuota SMTP verifikasi tidak tersia-sia.

### Optimasi Performa UI Register & Login
- **Melepas Filter SVG Displacement Berat (`lib/chat.js`)**: Menghapus pemanggilan `lens($(".lc"), 16, 12)` pada kartu login/register yang sebelumnya menjalankan `ResizeObserver`, pembuatan *normal-map* `<canvas>`, serta filter SVG `feGaussianBlur` + `feDisplacementMap` di setiap frame/resize.
- **Mengurangi Beban Compositing & Blur (`components/Chat.js` & `login-preview/login-preview.css`)**:
  - Menghapus kelas blur berlapis `.lq` pada kartu login dan kartu verifikasi email, serta menghapus `backdrop-filter: blur(4px)` pada overlay `.lp-back`.
  - Menambahkan `content-visibility: auto; contain-intrinsic-size: 520px` pada bagian-bagian pratinjau landing agar bagian di luar layar tidak ikut dirender saat formulir terbuka.
  - Membekukan interaksi & compositing `.lp-page` saat modal `.lp-open` aktif, serta menonaktifkan animasi goyang pada `.lc .logo`.
- **Menunda 42 Font Dekoratif (`app/layout.js` & `lib/chat.js`)**:
  - Sebelumnya `FONTS_EXTRA` mengunduh puluhan keluarga Google Fonts otomatis 300ms setelah halaman dimuat — tepat saat pengguna membuka halaman daftar.
  - Kini pemuatan font ekstra dipindahkan ke `window.__loadExtraFonts()` yang hanya dipicu setelah pengguna berhasil masuk (`boot()`).
- **Lazy Loading Gambar Pratinjau (`login-preview/login-preview.js`)**:
  - Menambahkan atribut `loading="lazy"` dan `decoding="async"` pada gambar-gambar pratinjau di bawah layar awal.

---

## 5. Aturan Firestore (`firestore.rules` & `firestore.txt`)

Kedua file aturan disinkronkan secara identik dengan tambahan validasi ketat untuk:
- `gameRooms/{roomId}` — Membatasi ID room (`^[A-Z0-9]{4,10}$`), jenis game yang sah (`uno`, `chess`, `word`, `draw`, `race`), batas maksimum 8 pemain, batas payload 60KB, query `list` terpaginasi (`bounded(40)`), dan otorisasi hapus hanya Host/Founder.
- `raceScores/{u}` — Hanya pemilik akun (`isSelf(u)`) yang boleh mencatat skor balapnya sendiri dengan rentang waktu (`8000..600000 ms`) dan top speed (`100..450 km/j`) tervalidasi.
- `donations/{id}` — Daftar terpaginasi (`bounded(50)`), pembuatan dokumen hanya oleh Founder, dan larangan ubah (`update: if false`) untuk menjaga integritas log donasi.
- `config/{d}` — Validasi tambahan agar kolom opsional `saweriaUrl` hanya boleh berisi tautan `https://saweria.co/...` yang sah.

> **Catatan Deploy:** Jangan lupa mem-publish ulang isi terbaru `firestore.rules` ke Firebase Console -> Firestore Database -> Rules agar fitur room multiplayer game, leaderboard balap, dan penyimpanan URL Saweria dapat berjalan di produksi.

---

## 6. Hasil Pengujian & Verifikasi

- **Build Produksi (`next build` / `compile_applet`)**: **Berhasil** tanpa error kompilasi maupun bundling.
- **Unit Test (`tests/games-donation-auth.test.mjs`, `tests/security-hardening.test.mjs`, `tests/voice.test.mjs`, `tests/bot-cmd.test.mjs`, `tests/security-and-dracin.test.mjs`)**: **41/41 tes lulus** (0 gagal), meliputi:
  - Kebijakan pendaftaran khusus `@gmail.com` & penolakan email non-Gmail / alias `+`.
  - Determinisme & mode acak Cek Khodam, mesin dek & Bot UNO, langkah legal & AI Bot Catur, Tebak Kata, normalisasi Tebak Gambar, serta generator kode room.
  - Validasi URL Discord Webhook anti-SSRF, validasi URL Saweria, normalisasi payload Saweria, dan verifikasi signature HMAC-SHA256 / token webhook.
  - Sinkronisasi byte-per-byte `firestore.rules` & `firestore.txt` beserta seluruh aturan keamanan eksisting.
