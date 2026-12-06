> **UPDATE:** keempat mesin keamanan (`sec_py`, `sec_go`, `sec_rb`, `sec_rust`) kini TypeScript di `app/api/sec_*/route.ts` + `lib/sec/core.ts`. File Python/Go/Ruby/Rust lama ada di `legacy-sec/`. Baca `UPDATE-SEC-TS.md`; bagian di bawah yang menyebut `api/sec_*.py|go|rb|rs` sudah usang.

# Panduan Setup Lengkap Alya Community (Dari Nol Sampai Produksi di Vercel)

Dokumen ini adalah panduan operasional end-to-end untuk membangun, mengamankan, menguji, mendeploy, dan mengoptimalkan visibilitas mesin pencari serta AI untuk **Alya Community** (Next.js 16 App Router + Firebase Auth & Firestore + Supabase Storage + Multi-Language Vercel Serverless Backend dalam Node.js, Rust, Python, Go, dan Ruby + SEO/Search Console).

Panduan ini dirancang agar pemula yang **belum memiliki akun GitHub, Firebase, Supabase, Cloudflare, maupun Vercel** dapat mengikuti setiap klik dan perintah dari awal hingga situs online secara aman, cepat, dan terindeks oleh Google, Bing, serta mesin pencari AI.

---

## Daftar Isi

1. [Gambaran Arsitektur & Peta Fitur](#1-gambaran-arsitektur--peta-fitur)
2. [Persiapan Awal & Pembuatan Akun Gratis](#2-persiapan-awal--pembuatan-akun-gratis)
3. [Instalasi & Menjalankan Proyek Secara Lokal](#3-instalasi--menjalankan-proyek-secara-lokal)
4. [Setup Firebase Lengkap (Auth, Firestore, Rules, App Check, & Pembatasan API Key)](#4-setup-firebase-lengkap)
5. [Setup Supabase Storage Lengkap (Bucket Media, SQL Policy, & Sinkronisasi Rules)](#5-setup-supabase-storage-lengkap)
6. [Setup Keamanan Lapis Ganda (Cloudflare Turnstile, App Check, & Kode Founder)](#6-setup-keamanan-lapis-ganda)
7. [Setup Web Push Notifikasi (Android, Desktop, & iOS PWA)](#7-setup-web-push-notifikasi)
8. [Setup API Eksternal (Dracin, Komik Webtoon, Anime, AIO Downloader, & AM Finder)](#8-setup-api-eksternal)
9. [Arsitektur Keamanan Backend Multi-Bahasa di Vercel (Node.js, Rust, Python, Go, & Ruby)](#9-arsitektur-keamanan-backend-multi-bahasa-di-vercel)
10. [Ensiklopedia Lengkap Environment Variables (.env.local & Vercel)](#10-ensiklopedia-lengkap-environment-variables)
11. [Upload ke GitHub & Deploy ke Vercel (Langkah Demi Langkah)](#11-upload-ke-github--deploy-ke-vercel)
12. [Setup Custom Domain, HTTPS, & Vercel Firewall](#12-setup-custom-domain-https--vercel-firewall)
13. [Setup SEO, Google Search Console, Bing Webmaster Tools, Sitemap, & AI Discoverability](#13-setup-seo-google-search-console-bing-webmaster-tools-sitemap--ai-discoverability)
14. [Verifikasi, Pengujian Otomatis, & Audit Keamanan Pasca-Deploy](#14-verifikasi-pengujian-otomatis--audit-keamanan-pasca-deploy)
15. [Manajemen Operasional, Rotasi Kunci Rahasia, & Pemeliharaan Berkala](#15-manajemen-operasional-rotasi-kunci-rahasia--pemeliharaan-berkala)
16. [Ensiklopedia Troubleshooting (Masalah Umum & Solusinya)](#16-ensiklopedia-troubleshooting)
17. [Checklist Final Go-Live](#17-checklist-final-go-live)

---

## 1. Gambaran Arsitektur & Peta Fitur

Sebelum mulai menekan tombol di berbagai dashboard, pahami peran setiap layanan agar kamu tahu persis ke mana harus melihat jika ada sesuatu yang perlu diatur atau diperbaiki.

### 1.1 Peran Setiap Layanan Cloud

| Layanan | Peran di Alya Community | Biaya Paket Awal | Wajib? |
| :--- | :--- | :--- | :--- |
| **GitHub** | Menyimpan kode sumber aplikasi dan memicu auto-deploy ke Vercel tiap kali ada pembaruan kode. | Gratis | Wajib |
| **Vercel** | Hosting frontend Next.js, Edge Middleware, API Node.js (`app/api/*`), serta fungsi serverless multi-bahasa Rust, Python, Go, dan Ruby (`api/*`). | Gratis (Hobby) | Wajib |
| **Firebase** | Autentikasi akun (Email/Password & Google), database realtime Firestore (chat, story, profil, role, like/komentar anime & dracin, pushSubs), dan Firebase App Check. | Gratis (Spark) | Wajib |
| **Supabase** | Penyimpanan file media berukuran besar (video maks 40 MB, GIF maks 8 MB, banner, dan foto resolusi tinggi) melalui Supabase Storage bucket publik. | Gratis (1 GB Storage) | Sangat Disarankan |
| **Cloudflare Turnstile** | Challenge anti-bot gratis (pengganti CAPTCHA yang tidak mengganggu pengguna) pada halaman Masuk, Daftar, dan login Google. | Gratis | Disarankan |
| **Kyzzz / Penyedia Streaming** | Sumber data katalog & episode untuk modul **Dracin** (Dramabox) dan **Komik** (Webtoon). API key hanya disimpan di server. | Sesuai penyedia | Wajib untuk Dracin & Komik |
| **OnlyM & AM Finder** | Sumber backend untuk perintah bot chat (`.dl`, `.amfind`). Semua media melewati proxy bertanda tangan HMAC. | Sesuai penyedia | Opsional (fitur bot) |
| **Google Search Console & Bing Webmaster** | Memverifikasi kepemilikan situs, mengirim `/sitemap.xml`, memantau indeks pencarian Google, Bing, dan mesin pencari AI. | Gratis | Wajib untuk SEO |

### 1.2 Peta Struktur Direktori Proyek

```text
alya-community/
├── app/
│   ├── layout.js                   # Root layout, integrasi next-seo.config.js, JSON-LD, font & tema gelap
│   ├── page.js                     # Halaman utama memuat komponen Chat & seluruh modul tab
│   ├── globals.css                 # Gaya global, tema pastel terang & mode gelap (--bg, --ink, dll.)
│   ├── robots.js                   # Generator dinamis /robots.txt (Googlebot, Bingbot, & AI crawlers)
│   ├── sitemap.js                  # Generator dinamis /sitemap.xml
│   ├── BingSiteAuth.xml/route.js   # Route verifikasi XML Bing Webmaster Tools
│   └── api/
│       ├── aio/route.js            # Proxy downloader AIO (dengan guard, rate limit, & SSRF check)
│       ├── aio/media/route.js      # Proxy media bertanda tangan HMAC (mendukung HTTP Range 206)
│       ├── amfind/route.js         # Proxy AM Finder preset Alight Motion
│       ├── anime/route.js          # Proxy katalog, jadwal, genre, donghua, & stream anime
│       ├── anime-image/route.js    # Proxy poster anime tervalidasi
│       ├── challenge/route.js      # Verifikasi Cloudflare Turnstile & penerbitan tiket HMAC
│       ├── dracin/route.js         # Proxy katalog, pencarian, detail, & stream Dracin (Dramabox)
│       ├── dracin/img/route.js     # Proxy poster Dracin + konversi HEIC ke WebP + blokir SSRF
│       ├── founder/route.js        # Verifikasi FOUNDER_CODE waktu konstan di server
│       ├── ip/route.js             # Pembacaan IP pengunjung tervalidasi
│       ├── komik/route.js          # Proxy katalog, jadwal, detail, & chapter komik Webtoon
│       ├── komik/img/route.js      # Proxy gambar Webtoon tervalidasi
│       └── push/route.js           # Pengirim Web Push notifikasi khusus Founder
├── api/
│   ├── sec_rust.rs                 # Vercel Rust Serverless Security Engine (HMAC-SHA256 & URI guard)
│   ├── sec_py.py                   # Vercel Python Serverless Security Engine (SSRF, XSS/SQLi, rate limit)
│   ├── sec_go.go                   # Vercel Go Serverless Security Engine (token bucket, netip, HMAC)
│   └── sec_rb.rb                   # Vercel Ruby Serverless Security Engine (IPAddr SSRF & OpenSSL HMAC)
├── components/
│   └── Chat.js                     # Komponen klien utama React
├── dracin/
│   ├── dracin.js                   # UI katalog, detail, & pemutar video vertikal Dracin
│   ├── dracin.css                  # Gaya mode terang & gelap Dracin
│   └── model.mjs                   # Normalisasi data drama, episode, cover, & helper proxy HEIC
├── komik/                          # Modul UI & model Komik Webtoon
├── anime-foryou/                   # Modul rekomendasi anime personal
├── anime-trending/                 # Modul peringkat trending anime mingguan
├── frames/                         # Konfigurasi bingkai avatar & efek profil
├── profile-effect/                 # Efek animasi profil (blackhole, dll.)
├── lib/
│   ├── server/guard.mjs            # Pusat pengaman backend Node.js (guard, limiter, safeHttpsUrl, readJson, App Check)
│   ├── seo.js                      # Helper URL kanonis, deskripsi, keyword, & builder Schema.org JSON-LD
│   ├── aio-sign.mjs                # Penandatanganan & verifikasi HMAC URL media
│   ├── challenge.mjs               # Penerbit & verifikator tiket Turnstile
│   ├── chat.js                     # Logika inti chat, story, komunitas, role, & integrasi Firebase/Supabase
│   ├── anime.js                    # Logika modul streaming anime
│   ├── setting.js                  # Konfigurasi terpusat membaca env NEXT_PUBLIC_*
│   └── ...                         # Utilitas pendukung lainnya
├── public/
│   ├── llms.txt                    # Panduan terstruktur khusus crawler & mesin pencari AI
│   ├── manifest.json               # Manifest PWA (Add to Home Screen)
│   ├── sw.js                       # Service Worker PWA & Web Push listener
│   ├── icons/                      # Ikon PWA, favicon, & badge
│   ├── frames/                     # Aset bingkai avatar
│   └── nametags/                   # Aset pita nametag
├── tests/                          # Suite pengujian otomatis Node.js (node --test)
├── middleware.js                   # Next.js Edge Security Firewall untuk semua /api/*
├── next.config.js                  # Konfigurasi Next.js & header keamanan (CSP, HSTS, CORP, dll.)
├── next-seo.config.js              # Konfigurasi SEO terpusat (title, description, OpenGraph, Twitter)
├── vercel.json                     # Konfigurasi multi-runtime Rust, Python, Go, Ruby & header API Vercel
├── Cargo.toml                      # Manifest Rust untuk Vercel Runtime
├── go.mod                          # Modul Go untuk Vercel Runtime
├── Gemfile                         # Konfigurasi Ruby untuk Vercel Runtime
├── firestore.txt                   # Sumber lengkap Firebase Firestore Security Rules
├── .env.example                    # Template seluruh Environment Variables
└── package.json                    # Dependensi & script npm
```

### 1.3 Alur Permintaan Keamanan (Defense in Depth)

Setiap kali pengguna atau penyerang memanggil endpoint API, permintaan melewati beberapa lapisan proteksi secara berurutan:

1. **Vercel Edge & `vercel.json` Headers**: Memasang `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`, dan `Cache-Control: no-store` pada `/api/*`.
2. **Next.js Edge Middleware (`middleware.js`)**: Menolak metode HTTP selain `GET`/`HEAD`/`POST`/`OPTIONS`, menolak URL di atas 2048 karakter, memblokir pola path traversal (`..`, `%2e%2e`, null byte `%00`), dan menolak permintaan `sec-fetch-site: cross-site`.
3. **Server Guard (`lib/server/guard.mjs`)**: Memverifikasi kecocokan header `Origin` dengan `Host`/`X-Forwarded-Host`, mengekstrak IP asli tervalidasi (`x-vercel-forwarded-for`, `cf-connecting-ip`, `x-forwarded-for`, `x-real-ip`), menegakkan pembatasan laju per IP dengan header `Retry-After`, membatasi ukuran body JSON (`readJson`), dan memverifikasi token Firebase App Check RS256 jika `APPCHECK_ENFORCE_API=1`.
4. **Validasi SSRF & Input**: Semua proxy URL (`safeHttpsUrl` dan `publicHttpUrl`) memblokir protokol non-HTTPS, kredensial di URL, port tidak standar, `localhost`, domain `.local`/`.internal`, IPv6 literal, serta seluruh rentang IP privat/loopback/metadata (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `100.64.0.0/10`, `224.0.0.0/4`).
5. **Layanan Keamanan Multi-Bahasa (`api/sec_rust.rs`, `api/sec_py.py`, `api/sec_go.go`, `api/sec_rb.rb`)**: Menyediakan engine independen lintas runtime untuk audit payload, pengecekan URL, rate limiting, dan verifikasi tanda tangan HMAC-SHA256 waktu konstan.
6. **Firestore Security Rules (`firestore.txt`)**: Pagar data paling akhir di sisi Google/Firebase—melindungi IP privat (`users/{uid}/private/info`), mencegah member memalsukan role/ban/timestamp, membatasi ukuran dokumen, dan memastikan hanya Founder yang bisa mengirim broadcast push.

---

## 2. Persiapan Awal & Pembuatan Akun Gratis

Kamu hanya memerlukan **1 akun email Google (Gmail)** yang aktif. Tidak diperlukan kartu kredit untuk seluruh layanan di bawah ini.

### 2.1 Daftar Perangkat Lunak Lokal (Opsional jika ingin tes di laptop/PC)

Jika kamu hanya ingin deploy langsung dari GitHub ke Vercel lewat browser HP/PC, kamu bisa melewati instalasi lokal. Namun jika ingin mengembangkan dan menjalankan test secara lokal, pasang:

1. **Node.js versi 20.9.0 atau lebih baru** (disarankan Node.js 22 LTS):
   - Unduh dari `https://nodejs.org`
   - Verifikasi di terminal:
     ```bash
     node -v
     npm -v
     ```
2. **Git**:
   - Unduh dari `https://git-scm.com`
   - Verifikasi:
     ```bash
     git --version
     ```
3. **OpenSSL** (sudah terpasang otomatis di Linux/macOS/Git Bash Windows) untuk membuat kunci acak `AIO_SECRET`, `CHALLENGE_SECRET`, dan `FOUNDER_CODE`.

### 2.2 Membuat 5 Akun Cloud Gratis

Lakukan secara berurutan agar semua akun terhubung rapi:

#### A. Akun GitHub (`https://github.com`)
1. Buka `https://github.com` → klik **Sign up**.
2. Masukkan email, buat password kuat, pilih username, dan verifikasi kode dari email.
3. Simpan kredensial login dengan aman (aktifkan 2FA di Settings → Password and authentication untuk keamanan akun).

#### B. Akun Firebase (`https://console.firebase.google.com`)
1. Buka `https://console.firebase.google.com`.
2. Langsung masuk menggunakan **akun Google** kamu (tidak perlu mendaftar akun baru).
3. Pastikan kamu berada di paket **Spark (No-cost / Gratis)**.

#### C. Akun Supabase (`https://supabase.com`)
1. Buka `https://supabase.com` → klik **Start your project**.
2. Pilih **Continue with GitHub** lalu beri izin akses ke akun GitHub kamu.
3. Buat Organization default (misal nama komunitas kamu) dengan paket **Free**.

#### D. Akun Vercel (`https://vercel.com`)
1. Buka `https://vercel.com` → klik **Sign Up**.
2. Pilih tipe paket **Hobby** (Gratis untuk proyek personal/komunitas).
3. Klik **Continue with GitHub** agar Vercel otomatis tersambung ke repository GitHub kamu.

#### E. Akun Cloudflare (`https://dash.cloudflare.com`) — Opsional tapi sangat direkomendasikan
1. Buka `https://dash.cloudflare.com/sign-up`.
2. Daftar dengan email dan password.
3. Akun ini gratis dan tidak membutuhkan domain berbayar untuk menggunakan **Cloudflare Turnstile**.

---

## 3. Instalasi & Menjalankan Proyek Secara Lokal

Bagian ini menjelaskan cara menjalankan proyek di komputer sendiri sebelum di-deploy ke Vercel.

### 3.1 Clone atau Ekstrak Proyek

Jika proyek sudah berada di GitHub:
```bash
git clone https://github.com/USERNAME_KAMU/alya-community.git
cd alya-community
```

Jika proyek masih berbentuk folder lokal di komputer kamu, buka terminal langsung di dalam folder root proyek tersebut (folder yang berisi `package.json`).

### 3.2 Instal Dependensi Node.js

```bash
npm install
```

Dependensi utama yang terpasang dari `package.json`:
- `next` (`^16.0.0`): Framework App Router, API routes, Edge Middleware, sitemap, dan robots.
- `react` & `react-dom` (`^19.0.0`): Runtime UI.
- `firebase` (`^10.12.2`): SDK klien Firebase Auth, Firestore, dan App Check.
- `hls.js` (`^1.6.0`): Pemutar stream video `.m3u8` untuk Anime dan Dracin pada browser non-Safari.
- `jose` (`^5.9.6`): Verifikasi JWT RS256 Firebase App Check di server tanpa perlu `firebase-admin`.
- `web-push` (`^3.6.7`): Pengiriman Web Push notifikasi terenkripsi VAPID.
- `jsdom` (`^26.1.0`, devDependency): Pengujian DOM di suite `npm test`.

### 3.3 Membuat File `.env.local`

Salin template `.env.example` menjadi `.env.local`:

```bash
cp .env.example .env.local
```

Di Windows PowerShell:
```powershell
Copy-Item .env.example .env.local
```

> **PENTING**: File `.env.local` sudah tercantum di `.gitignore`. **Jangan pernah** menghapus `.env.local` dari `.gitignore` dan **jangan pernah** menempelkan nilai rahasia langsung ke kode sumber atau mengirimnya ke GitHub.

### 3.4 Menjalankan Server Pengembangan Lokal

Setelah `.env.local` diisi minimal konfigurasi Firebase (dari Bagian 4):

```bash
npm run dev
```

Buka browser dan kunjungi:
```text
http://localhost:3000
```

Untuk menguji build produksi di lokal (persis seperti yang dijalankan Vercel):
```bash
npm run build
npm run start
```

---

## 4. Setup Firebase Lengkap

Firebase adalah fondasi utama Alya Community untuk manajemen akun, chat real-time, story, profil, role, like/komentar, dan daftar perangkat notifikasi.

### 4.1 Membuat Project Firebase Baru

1. Masuk ke `https://console.firebase.google.com`.
2. Klik **Create a project** (atau **Add project**).
3. Masukkan nama project, misalnya `alya-community`.
4. Pada langkah Google Analytics:
   - Kamu boleh mengaktifkan (opsional, akan menghasilkan `measurementId`) atau mematikannya jika ingin lebih cepat.
5. Klik **Create project** dan tunggu hingga muncul tulisan **Your Firebase project is ready** → klik **Continue**.

### 4.2 Mendaftarkan Web App & Mengambil `firebaseConfig`

1. Di halaman beranda project Firebase, klik ikon **Web (`</>`)** di bawah judul project (atau klik ⚙️ **Project settings → General → Your apps → Add app → Web**).
2. Isi **App nickname**, misalnya `Alya Web`.
3. **Jangan** centang "Also set up Firebase Hosting" (karena kita memakai Vercel).
4. Klik **Register app**.
5. Firebase akan menampilkan objek `firebaseConfig` seperti ini:
   ```javascript
   const firebaseConfig = {
     apiKey: "AIzaSy...",
     authDomain: "alya-community-xxxxx.firebaseapp.com",
     projectId: "alya-community-xxxxx",
     storageBucket: "alya-community-xxxxx.firebasestorage.app",
     messagingSenderId: "123456789012",
     appId: "1:123456789012:web:abcdef1234567890",
     measurementId: "G-XXXXXXXXXX"
   };
   ```
6. Petakan **setiap nilai** tersebut ke Environment Variables berikut:

| Kunci di `firebaseConfig` | Nama Environment Variable |
| :--- | :--- |
| `apiKey` | `NEXT_PUBLIC_FIREBASE_API_KEY` |
| `authDomain` | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` |
| `projectId` | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` |
| `storageBucket` | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` |
| `messagingSenderId` | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` |
| `appId` | `NEXT_PUBLIC_FIREBASE_APP_ID` |
| `measurementId` | `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` |

> **Catatan keamanan**: Nilai `NEXT_PUBLIC_FIREBASE_*` memang bersifat publik secara desain agar browser dapat berbicara dengan proyek Firebase kamu. Keamanan data tidak berasal dari menyembunyikan config ini, melainkan dari **Firestore Rules**, **App Check**, dan **HTTP Referrer Restrictions** (langkah 4.6 & 4.7).

### 4.3 Mengaktifkan Firebase Authentication

1. Di menu kiri Firebase Console, klik **Build → Authentication**.
2. Klik tombol **Get started**.
3. Di tab **Sign-in method**, aktifkan dua penyedia login berikut:
   - **Email/Password**:
     - Klik **Email/Password**.
     - Nyalakan saklar **Enable** (baris pertama). Biarkan *Email link (passwordless)* tetap mati.
     - Klik **Save**.
   - **Google**:
     - Klik **Add new provider → Google**.
     - Nyalakan saklar **Enable**.
     - Isi **Project public-facing name** dengan `Alya Community`.
     - Pilih **Project support email** (email Gmail kamu).
     - Klik **Save**.
4. **Penguatan Keamanan Auth** (sangat disarankan):
   - Buka tab **Settings → User actions**.
   - Pastikan **Email enumeration protection** dalam kondisi **Enabled** agar orang luar tidak bisa menebak alamat email mana saja yang terdaftar.
   - Buka tab **Settings → Authorized domains**:
     - Secara default `localhost` dan `*.firebaseapp.com` sudah ada.
     - Nanti setelah deploy ke Vercel (Bagian 11), **wajib tambahkan** domain Vercel kamu (contoh: `alyaoffcid.my.id`) dan custom domain kamu di sini, kalau tidak login Google akan gagal dengan error `auth/unauthorized-domain`.

### 4.4 Membuat Database Cloud Firestore

1. Di menu kiri Firebase Console, klik **Build → Firestore Database**.
2. Klik **Create database**.
3. Pilih **Database ID**: `(default)`.
4. Pilih **Location / Region**: pilih yang paling dekat dengan pengguna Indonesia, yaitu **`asia-southeast1` (Singapore)** atau **`asia-southeast2` (Jakarta)**.
   > Peringatan: Lokasi Firestore **tidak bisa diubah** setelah dibuat. Pastikan memilih Asia Tenggara agar latensi chat cepat.
5. Pada langkah **Secure rules**, pilih **Start in production mode** (semua akses diblokir dulu sampai kita memasang rules resmi dari `firestore.txt`).
6. Klik **Create** dan tunggu 15–30 detik hingga database siap.

### 4.5 Memasang Firestore Security Rules (`firestore.txt`)

Ini adalah langkah **PALING KRUSIAL** untuk mencegah kebocoran data anggota.

1. Buka file `firestore.txt` yang ada di root proyek kamu menggunakan teks editor.
2. Cari baris 50 dan 51 yang mengandung domain Supabase lama:
   ```text
   xwgjkrgonyrqfrlbrrzn
   ```
3. Ganti kedua kemunculan `xwgjkrgonyrqfrlbrrzn` dengan **Project Ref** Supabase milik kamu sendiri (bagian subdomain depan dari URL Supabase kamu; misalnya jika URL Supabase kamu `https://abcd1234efgh.supabase.co`, maka ganti dengan `abcd1234efgh`).
   - Jika kamu belum membuat Supabase, kerjakan dulu [Bagian 5](#5-setup-supabase-storage-lengkap) sebelum mem-publish rules ini, atau publish sekarang lalu update lagi segera setelah Supabase dibuat.
4. Salin **seluruh isi** `firestore.txt` (dari baris pertama `rules_version = '2';` sampai kurung kurawal penutup terakhir).
5. Buka **Firebase Console → Firestore Database → tab Rules**.
6. Hapus semua aturan bawaan di editor Firebase, tempel isi `firestore.txt` yang sudah diperbarui, lalu klik **Publish**.

#### Ringkasan Koleksi yang Dilindungi oleh `firestore.txt`

| Koleksi / Path Firestore | Fungsi | Siapa yang Boleh Baca/Tulis |
| :--- | :--- | :--- |
| `config/community` | Pengaturan global komunitas & identitas Founder pertama | Baca: semua user login. Buat pertama kali: hanya 1 kali oleh Founder. Ubah: Founder/staf berizin. |
| `users/{uid}` | Profil publik (nama, username, bio, foto, frame, role, level) | Baca: user login. Tulis: pemilik sendiri (kolom sensitif `role`, `banned`, `joined` dikunci). |
| `users/{uid}/private/info` | Data sensitif termasuk alamat IP pengguna | Hanya pemilik sendiri, Founder, dan staf dengan izin `banip`. Member biasa ditolak! |
| `users/{uid}/animeFavorites` | Daftar anime favorit pengguna | Pemilik (tulis) & user login (baca profil). |
| `users/{uid}/dracinProgress` | Progres tontonan episode Dracin per akun | Hanya pemilik sendiri. |
| `bans/{ipHash}` | Daftar IP yang diblokir | `get` 1 dokumen untuk cek diri sendiri; `list`/tulis hanya staf berizin `banip`. |
| `messages/{id}` | Pesan Global Chat | User login tidak dibanned; timestamp divalidasi `request.time`; gambar/video divalidasi origin. |
| `dmRooms/{roomId}/messages/{id}` | Pesan Private Chat antar dua anggota | Hanya 2 peserta dalam room tersebut. |
| `stories/{id}` | Story foto/video, like, dan daftar penonton | User login tidak dibanned; kepemilikan dijaga saat hapus. |
| `animeEps/{epId}` & `dracinEps/{vidId}` | Like, komentar, dan jumlah tayang episode | User login tidak dibanned; setiap komentar & vote divalidasi uid pemanggil. |
| `pushSubs/{uidHash}` | Langganan Web Push perangkat anggota | Tulis/hapus: pemilik perangkat. Baca massal (`list`): **HANYA Founder** (dipakai `/api/push`). |

#### Uji Rules Menggunakan Firebase Rules Playground (Wajib Dilakukan)

1. Di halaman **Firestore Database → Rules**, klik tombol **Rules Playground** (di sisi kiri bawah editor).
2. Lakukan 3 simulasi pengujian:
   - **Tes 1 (Harus DITOLAK / Denied)**:
     - Simulation type: `get`
     - Location: `/users/userA/private/info`
     - Authenticated: `true`, Firebase UID: `userB` (bukan pemilik & bukan founder)
     - Hasil yang benar: **Simulated read denied**.
   - **Tes 2 (Harus DITOLAK / Denied)**:
     - Simulation type: `list`
     - Location: `/pushSubs`
     - Authenticated: `true`, Firebase UID: `memberBiasa`
     - Hasil yang benar: **Simulated read denied**.
   - **Tes 3 (Harus DITOLAK / Denied)**:
     - Simulation type: `update`
     - Location: `/users/userB`
     - Authenticated: `true`, Firebase UID: `userB`
     - Data: ubah `role` menjadi `"founder"`
     - Hasil yang benar: **Simulated write denied**.

### 4.6 Mengaktifkan Firebase App Check (reCAPTCHA v3)

Firebase App Check memastikan hanya browser asli yang membuka website kamu yang boleh mengakses Firestore, Auth, dan endpoint `/api/*`. Skrip pencuri data dari terminal/Termux akan otomatis ditolak.

1. Buka **Google reCAPTCHA Admin Console** di `https://www.google.com/recaptcha/admin/create`.
2. Isi **Label**: `Alya Community App Check`.
3. Pilih **reCAPTCHA type**: **Score based (v3)**.
4. Di bagian **Domains**, tambahkan:
   - Domain Vercel kamu (misal `alyaoffcid.my.id`)
   - Custom domain kamu (jika ada)
   - `localhost` (untuk pengembangan lokal)
5. Klik **Submit** → kamu akan mendapatkan **Site Key** dan **Secret Key**.
6. Kembali ke **Firebase Console → Build → App Check → tab Apps**.
7. Klik Web App kamu → pilih **reCAPTCHA v3** → tempel **Secret Key** dari langkah 5 → atur Token TTL (default `1 hour` sudah bagus) → klik **Save**.
8. Simpan **Site Key** (bukan Secret Key!) ke Environment Variable:
   ```text
   NEXT_PUBLIC_APPCHECK_SITE_KEY=6Le...site_key_kamu...
   ```
9. **Tahap Enforce (Setelah Deploy & Teruji)**:
   - Jangan langsung menyalakan `APPCHECK_ENFORCE_API=1` sebelum kamu menguji login di production!
   - Setelah situs live dan kamu melihat grafik **Verified requests** di Firebase App Check mendekati 100%, barulah:
     1. Di Firebase Console → App Check → tab **APIs** → klik **Enforce** pada **Cloud Firestore** dan **Authentication**.
     2. Di Vercel Environment Variables, set `APPCHECK_ENFORCE_API=1` lalu Redeploy.
10. **Debug Token untuk Localhost**:
    - Saat menjalankan `npm run dev` dengan App Check aktif, buka DevTools Console browser; Firebase akan mencetak `App Check debug token: xxxxxxxx-xxxx-...`.
    - Masuk ke **Firebase Console → App Check → Apps → menu titik tiga (⋮) → Manage debug tokens → Add debug token** lalu tempel token tersebut agar localhost diizinkan.

### 4.7 Membatasi Firebase Web API Key di Google Cloud Console

Meskipun Firebase API Key memang publik, kamu tetap wajib membatasinya agar tidak bisa disalahgunakan dari domain lain:

1. Buka `https://console.cloud.google.com/apis/credentials` dan pastikan project Firebase kamu terpilih di dropdown atas.
2. Cari kunci bernama **Browser key (auto created by Firebase)** → klik namanya.
3. Di bagian **Set an application restriction**, pilih **Websites**.
4. Di **Website restrictions**, tambahkan:
   - `https://namaprojek.vercel.app/*`
   - `https://domainkamu.com/*` (jika pakai custom domain)
   - `http://localhost:3000/*` (hapus jika sudah tidak dev di lokal)
5. Klik **Save** (perubahan butuh waktu sekitar 5 menit untuk aktif).

---

## 5. Setup Supabase Storage Lengkap

Supabase Storage digunakan oleh Alya Community untuk menyimpan **video (hingga 40 MB)**, **GIF (hingga 8 MB)**, **banner komunitas**, dan **foto beresolusi besar** yang tidak cocok disimpan sebagai base64 di Firestore.

> Tanpa Supabase, fitur chat teks, stiker kecil, anime, dracin, dan komik tetap bisa berjalan, tetapi upload video dan banner GIF akan nonaktif.

### 5.1 Membuat Project Supabase Baru

1. Masuk ke `https://supabase.com/dashboard`.
2. Klik **New project**.
3. Pilih Organization kamu.
4. Isi formulir:
   - **Name**: `alya-media` (bebas).
   - **Database Password**: klik **Generate a password** dan simpan di password manager (kamu tidak perlu memasukkannya ke Vercel karena aplikasi ini hanya memakai Supabase Storage API).
   - **Region**: pilih **Southeast Asia (Singapore)** (`ap-southeast-1`) agar kecepatan upload/download cepat untuk pengguna Indonesia.
   - **Pricing Plan**: **Free**.
5. Klik **Create new project** dan tunggu 1–2 menit sampai status project berubah menjadi hijau (Active).

### 5.2 Membuat Bucket `media` & Policy Upload via SQL Editor

1. Di sidebar kiri dashboard Supabase, klik **SQL Editor**.
2. Klik **New query** (atau tombol `+`).
3. Tempel persis query SQL berikut:

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  41943040,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/3gpp'
  ]
)
on conflict (id) do update
  set
    public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media upload anon" on storage.objects;
create policy "media upload anon" on storage.objects
  for insert
  to anon
  with check (bucket_id = 'media');
```

4. Klik **Run** (atau tekan `Ctrl + Enter` / `Cmd + Enter`).
5. Pastikan hasil di bagian bawah menampilkan **`Success. No rows returned`**.

#### Penjelasan Keamanan Policy SQL di Atas:
- `public = true`: File yang sudah diunggah dapat dibaca langsung lewat URL HTTPS publik oleh seluruh anggota komunitas tanpa perlu signed URL yang cepat kedaluwarsa.
- `file_size_limit = 41943040`: Membatasi ukuran maksimal per file tepat **40 MB** (`40 * 1024 * 1024` byte), sesuai dengan `videoMax: 40` di `lib/setting.js`.
- `allowed_mime_types`: Memblokir unggahan file berbahaya seperti `.html`, `.svg`, `.js`, `.exe`, atau `.php` di level storage server! Hanya gambar & video standar yang diterima.
- **Tidak ada policy `UPDATE` maupun `DELETE` untuk `anon`**: Pengguna di browser hanya bisa mengunggah file baru (`INSERT`), tidak pernah bisa menimpa atau menghapus file milik anggota lain.

### 5.3 Verifikasi Bucket di Dashboard Storage

1. Di sidebar kiri Supabase, klik **Storage**.
2. Pastikan bucket bernama **`media`** muncul dengan label **Public**.
3. Klik menu **Policies** di bawah Storage dan pastikan policy `"media upload anon"` aktif untuk operasi `INSERT`.

### 5.4 Mengambil Project URL & Publishable/Anon Key

1. Di sidebar kiri Supabase, klik **Project Settings** (ikon gerigi paling bawah) → klik **API** (atau **Data API / API Keys**).
2. Catat 3 nilai ini untuk Environment Variables:
   - **Project URL**: bentuknya `https://<PROJECT_REF>.supabase.co` → isi ke `NEXT_PUBLIC_SUPABASE_URL`.
   - **anon / publishable key**: kunci publik (`eyJhbGci...` atau `sb_publishable_...`) → isi ke `NEXT_PUBLIC_SUPABASE_KEY`.
   - **Bucket Name**: `media` → isi ke `NEXT_PUBLIC_SUPABASE_BUCKET`.

> **PERINGATAN KERAS**: **JANGAN PERNAH** menggunakan `service_role` / `secret` key di `NEXT_PUBLIC_SUPABASE_KEY`! Hanya gunakan **anon / publishable key**.

### 5.5 Menyinkronkan Project Ref Supabase ke `firestore.txt`

1. Ambil bagian `<PROJECT_REF>` dari URL Supabase kamu.
   - Contoh: jika URL adalah `https://kzmnpqrstuvwxyz12345.supabase.co`, maka Project Ref-nya adalah `kzmnpqrstuvwxyz12345`.
2. Buka `firestore.txt` baris 50–51, ganti `xwgjkrgonyrqfrlbrrzn` dengan `kzmnpqrstuvwxyz12345`.
3. Salin ulang isi `firestore.txt` ke **Firebase Console → Firestore Database → Rules** dan klik **Publish**.
4. Jika kamu tidak mengganti ref ini di Firestore Rules, setiap upload foto/video dari Supabase akan ditolak oleh Firestore saat anggota mencoba mengirim pesan atau story!

### 5.6 Memantau Kuota Gratis Supabase

Paket gratis Supabase menyediakan **1 GB penyimpanan** dan **5 GB bandwidth keluar per bulan** (dapat berubah mengikuti kebijakan terbaru Supabase).
- Cek pemakaian secara berkala di **Organization Settings → Usage**.
- Karena tidak ada policy delete dari browser, Founder dapat membersihkan file lama yang tidak terpakai langsung lewat dashboard **Supabase → Storage → media**.


---

## 6. Setup Keamanan Lapis Ganda

### 6.1 Membuat Kunci Rahasia Server Secara Aman (Kriptografis)

Kamu membutuhkan 3 kunci rahasia acak yang kuat untuk server:
1. `AIO_SECRET` — minimal 32 karakter (dipakai menandatangani URL media `/api/aio/media` dengan HMAC-SHA256).
2. `CHALLENGE_SECRET` — minimal 32 karakter (dipakai menandatangani tiket Turnstile & verifikasi HMAC pada backend Rust, Python, Go, dan Ruby).
3. `FOUNDER_CODE` — minimal 16 karakter (dipakai saat klaim hak Founder pertama kali lewat `/api/founder`).

#### Cara Generate Kunci Acak

**Menggunakan OpenSSL (Linux / macOS / Git Bash Windows):**
```bash
openssl rand -base64 48
```
Jalankan perintah itu 3 kali untuk menghasilkan 3 nilai unik yang berbeda (jangan gunakan nilai yang sama untuk ketiganya!).

**Menggunakan Node.js (jika tidak ada OpenSSL):**
```bash
node -e "for (const k of ['AIO_SECRET','CHALLENGE_SECRET','FOUNDER_CODE']) console.log(k + '=' + require('crypto').randomBytes(36).toString('base64url'))"
```

**Menggunakan Python 3:**
```bash
python3 -c "import secrets; [print(f'{k}={secrets.token_urlsafe(36)}') for k in ('AIO_SECRET','CHALLENGE_SECRET','FOUNDER_CODE')]"
```

> **Tips Keamanan `FOUNDER_CODE`**:
> - Saat pertama kali deploy, isi `FOUNDER_CODE` di Vercel, lalu buka aplikasi, login dengan akun utama kamu, dan klaim role **Founder**.
> - Setelah akun kamu resmi menjadi Founder di Firestore (`config/community`), kamu bisa **menghapus atau mengosongkan** `FOUNDER_CODE` di Vercel lalu redeploy, sehingga endpoint klaim founder otomatis nonaktif permanen!

### 6.2 Setup Cloudflare Turnstile (Anti-Bot Login)

Cloudflare Turnstile mencegah bot mendaftar massal atau melakukan brute-force pada halaman login tanpa menyuruh pengguna memilih gambar lampu lalu lintas.

1. Masuk ke `https://dash.cloudflare.com`.
2. Di menu sidebar kiri, klik **Turnstile**.
3. Klik **Add widget** (atau **Add site**).
4. Isi konfigurasi:
   - **Widget name**: `Alya Community Login`.
   - **Hostname Management → Add Hostnames**:
     - Masukkan domain Vercel kamu (contoh: `alyaoffcid.my.id`)
     - Masukkan custom domain kamu (jika ada)
     - Masukkan `localhost` (jika ingin dites di lokal)
   - **Widget Mode**: pilih **Managed** (paling nyaman untuk pengguna, otomatis tanpa klik untuk manusia normal).
5. Klik **Create**.
6. Salin dua kunci yang muncul:
   - **Site Key** → isi ke `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
   - **Secret Key** → isi ke `TURNSTILE_SECRET_KEY` (rahasia server saja!)
7. Pastikan `CHALLENGE_SECRET` juga sudah diisi (minimal 32 karakter) karena `/api/challenge` menerbitkan tiket HMAC yang terikat ke IP pengunjung selama 2 menit (`TTL = 120_000 ms`).

#### Perilaku Turnstile di Aplikasi:
- Jika `NEXT_PUBLIC_TURNSTILE_SITE_KEY` **kosong**: challenge dilewati (cocok saat baru pertama kali tes).
- Jika `NEXT_PUBLIC_TURNSTILE_SITE_KEY` **terisi** tetapi `TURNSTILE_SECRET_KEY` atau `CHALLENGE_SECRET` **kosong**: login akan ditolak server dengan HTTP 500 demi mencegah bypass keamanan.

---

## 7. Setup Web Push Notifikasi

Fitur Web Push memungkinkan **Founder** mengirim pengumuman (tab Broadcast) langsung ke layar kunci HP Android, Desktop (Chrome/Edge/Firefox), maupun iPhone (iOS 16.4+ PWA) meskipun tab browser sedang ditutup.

### 7.1 Membuat Pasangan Kunci VAPID

Jalankan perintah berikut di terminal proyek kamu:

```bash
npx web-push generate-vapid-keys
```

Output yang keluar akan berbentuk seperti ini:
```text
=======================================
Public Key:
BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U

Private Key:
UUxI4O8-FbRouAevSmBQ6o18hgE4nSG3qwvJTfKc-ls
=======================================
```

### 7.2 Mengisi Environment Variables Web Push

| Variabel | Nilai yang Diisi | Sifat |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Nilai `Public Key` dari langkah 7.1 | Publik (terbaca browser untuk subscribe) |
| `VAPID_PRIVATE_KEY` | Nilai `Private Key` dari langkah 7.1 | **RAHASIA SERVER** (jangan pernah masuk Git!) |
| `VAPID_SUBJECT` | `mailto:emailkamu@gmail.com` atau `https://domainkamu.com` | Server |

### 7.3 Syarat Agar Notifikasi Push Bekerja

1. **Wajib HTTPS & Production Build**: Service worker (`/sw.js`) hanya aktif penuh pada mode production (`npm run build && npm run start` atau langsung di Vercel HTTPS).
2. **Rules Firestore `pushSubs` Ter-publish**: Endpoint `/api/push` memakai token Firebase milik pemanggil untuk membaca koleksi `pushSubs`. Karena `firestore.txt` hanya mengizinkan Founder membaca seluruh dokumen `pushSubs`, member biasa otomatis ditolak dengan HTTP `403`.
3. **Izin di Perangkat Pengguna**:
   - **Android (Chrome/Edge/Brave)**: Buka Pengaturan di aplikasi → nyalakan toggle **Notifikasi** → tekan **Izinkan / Allow**.
   - **Desktop (Chrome/Firefox/Edge)**: Sama, nyalakan toggle Notifikasi dan izinkan di popup browser.
   - **iPhone / iPad (iOS 16.4+)**: Buka situs di **Safari** → klik tombol **Share (Bagikan)** → pilih **Tambahkan ke Layar Utama (Add to Home Screen)** → buka aplikasi dari ikon layar utama → baru nyalakan toggle **Notifikasi**.
4. **Pembersihan Otomatis**: Jika perangkat pengguna sudah mencabut izin atau kedaluwarsa (`404` / `410`), `/api/push` otomatis menghapus dokumen langganan tersebut dari Firestore agar pengiriman berikutnya tetap cepat.

---

## 8. Setup API Eksternal

Semua API pihak ketiga dipanggil **hanya dari sisi server** (Next.js API Routes) sehingga API key tidak pernah terlihat di DevTools Network browser maupun di kode bundle JavaScript klien.

### 8.1 API Kyzzz (`APIKEY_KYZZZ`) — Dracin & Komik Webtoon

Satu kunci `APIKEY_KYZZZ` dipakai bersama oleh dua modul utama:
- **Dracin (Dramabox)**: `app/api/dracin/route.js` → `https://api.kyzzz.xyz/api/streaming/dramabox/{home,browse,feed,detail,stream,search}`
- **Komik (Webtoon)**: `app/api/komik/route.js` → `https://api.kyzzz.xyz/api/manga/webtoon/{home,search,detail,download,jadwal}`

Langkah setup:
1. Dapatkan API key aktif dari penyedia Kyzzz (`api.kyzzz.xyz`).
2. Masukkan nilai kunci ke Environment Variable server **`APIKEY_KYZZZ`** (baik di `.env.local` maupun Vercel).
3. **Catatan Poster Dracin (HEIC/CDN)**:
   - CDN Melolo/ByteDance sering mengirim poster dalam format `.heic` yang tidak bisa dirender langsung oleh Chrome/Android.
   - Aplikasi ini sudah dilengkapi endpoint **`/api/dracin/img`** yang secara otomatis mendeteksi magic byte gambar, memblokir URL internal/SSRF, dan melakukan transcoding aman ke WebP/JPEG sehingga seluruh poster tampil tajam di semua browser.

### 8.2 API Anime & Donghua (`app/api/anime/route.js`)

Modul Anime bekerja tanpa API key tambahan memakai sumber publik di bawah. **Khusus Donghua wajib mengisi `APIKEY_KYZZZ`** (kunci api.kyzzz.xyz, sama dengan yang dipakai Komik):
- Katalog & stream utama: `https://xyz-api.animein.net` (dapat di-override via env opsional `ANIME_API_BASE_URL`).
- Jadwal & pencarian tambahan Samehadaku: `https://www.sankavollerei.web.id/anime/samehadaku` (opsional `SAMEHADAKU_API_URL`, `SCHEDULE_API_URL`).
- Donghua (Anichin lewat `https://api.kyzzz.xyz/api/anime/anichin`: list, series, search, detail, episode, schedule; video OK.ru lewat resolver bertanda tangan `/api/aio/media`). Kunci di env `APIKEY_KYZZZ`, base URL opsional `DONGHUA_API_URL`.
- Metadata & poster cadangan: Jikan v4 (MyAnimeList) & Kitsu.
- Proxy poster tervalidasi: `/api/anime-image`.

> **PENTING untuk Donghua**: Karena resolver OK.ru menyalurkan video lewat `/api/aio/media` bertanda tangan, pastikan **`AIO_SECRET`** (minimal 32 karakter) **wajib diisi** di Environment Variables meskipun kamu tidak memakai fitur downloader `.tt`/`.ig`!

### 8.3 API Bot Chat Downloader & AM Finder (`APIKEY_KYZZZ`)

Jika kamu ingin mengaktifkan perintah bot di ruang obrolan (`.dl`, `.amfind`):
1. **AIO Downloader (`app/api/aio/route.js`)**:
   - Penyedia default: `https://api.kyzzz.xyz/api/download/aio` (dapat disesuaikan di `lib/setting.js`).
   - Downloader memakai **`APIKEY_KYZZZ`** (sama dengan donghua dan AM Finder).
   - Isi **`AIO_SECRET`** dengan string acak minimal 32 karakter (untuk menandatangani URL di `/api/aio/media`).
2. **AM Finder Preset Alight Motion (`app/api/amfind/route.js`)**:
   - Penyedia default: `https://api.kyzzz.xyz/api/tools/amfind`.
   - AM Finder memakai **`APIKEY_KYZZZ`** (sama dengan donghua), tidak perlu kunci terpisah.
3. Jika kamu ingin mematikan bot sementara tanpa menghapus kode, ubah `enabled: false` di `lib/setting.js` pada blok `bot.aio` atau `bot.amfind`.

---

## 9. Arsitektur Keamanan Backend Multi-Bahasa di Vercel

Proyek ini tidak hanya mengandalkan Node.js, melainkan juga menyertakan **4 layanan keamanan backend native** dalam bahasa pemrograman lain yang didukung secara resmi oleh **Vercel Serverless Functions**, sehingga sistem keamanan berjalan terisolasi lintas runtime dan terkonfigurasi otomatis melalui `vercel.json`.

### 9.1 Ringkasan 5 Bahasa Backend dalam Proyek

| Bahasa | File Handler & Manifest | Endpoint di Vercel | Fungsi Keamanan Utama |
| :--- | :--- | :--- | :--- |
| **JavaScript / Node.js** | `middleware.js`, `lib/server/guard.mjs`, `app/api/**/route.js` | `/api/*` | Edge firewall (metode HTTP, panjang URL, blokir traversal & cross-site), App Check RS256, rate limiter per IP, batas payload JSON, SSRF guard, proxy media & gambar. |
| **Rust** | `api/sec_rust.rs` + `Cargo.toml` | `/api/sec_rust` | Verifikasi tanda tangan **HMAC-SHA256** waktu konstan (`hmac` + `sha2` + `hex`), inspeksi URI & payload berbahaya (null byte, traversal, XSS, SQLi, metadata IP), pemeriksaan `Origin`/`Sec-Fetch-Site`, batas body 8 KB, compiled binary performa tinggi (`vercel_runtime`). |
| **Python 3** | `api/sec_py.py` (100% stdlib) | `/api/sec_py` | Validasi URL HTTPS & pencegahan SSRF berbasis modul `ipaddress` (blokir IPv4/IPv6 privat, loopback, link-local, multicast, reserved), pemindai ancaman XSS/SQLi/Command Injection, sliding-window rate limiter, verifikasi HMAC waktu konstan (`hmac.compare_digest`). |
| **Go** | `api/sec_go.go` + `go.mod` (100% stdlib) | `/api/sec_go` | Rate limiter thread-safe berbasis `sync.Mutex` per IP tervalidasi (`net/netip.ParseAddr`), pembatasan body ketat (`http.MaxBytesReader` 8 KB), validasi SSRF `netip`, verifikasi HMAC waktu konstan (`crypto/subtle.ConstantTimeCompare`). |
| **Ruby** | `api/sec_rb.rb` + `Gemfile` (100% stdlib) | `/api/sec_rb` | Validasi `Origin` & `Sec-Fetch-Site`, blokir rentang IPv4/IPv6 privat memakai `IPAddr`, verifikasi HMAC-SHA256 waktu konstan memakai `OpenSSL.fixed_length_secure_compare`, dan header keamanan ketat. |

### 9.2 Cara Kerja `vercel.json` Bersama Next.js

File `vercel.json` di root proyek mengatur dua hal penting:
1. **`functions`**: Memberi batas `maxDuration: 15` detik pada `api/sec_rust.rs`, `api/sec_py.py`, `api/sec_go.go`, dan `api/sec_rb.rb`, serta mengecualikan folder besar (`tests`, `.next`, `node_modules`, `public`) dari bundel fungsi Python agar ukuran deployment tetap ramping dan cold-start cepat.
2. **`headers`**: Memastikan seluruh path `/api/(.*)`—baik yang dilayani Next.js maupun fungsi Rust/Python/Go/Ruby—selalu mengembalikan header keamanan:
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: DENY`
   - `Referrer-Policy: no-referrer`
   - `Cross-Origin-Resource-Policy: same-origin`
   - `X-Permitted-Cross-Domain-Policies: none`
   - `Cache-Control: no-store, max-age=0`

### 9.3 Menguji Endpoint Keamanan Multi-Bahasa Setelah Deploy ke Vercel

Setelah situs live di `https://NAMAPROJEK.vercel.app`, uji seluruh runtime dengan `curl`:

```bash
DOMAIN="https://namaprojek.vercel.app"

curl -sS "$DOMAIN/api/sec_rust"
curl -sS "$DOMAIN/api/sec_py"
curl -sS "$DOMAIN/api/sec_go"
curl -sS "$DOMAIN/api/sec_rb"
```

Masing-masing akan membalas JSON status aktif, contoh:
```json
{"ok":true,"engine":"rust","guard":"active","checks":["origin","sec-fetch-site","hmac-sha256","uri-sanitizer"]}
```

Uji penolakan permintaan lintas situs (semuanya harus membalas HTTP **403**):
```bash
curl -sS -o /dev/null -w "RUST:%{http_code}\n" -H "sec-fetch-site: cross-site" "$DOMAIN/api/sec_rust"
curl -sS -o /dev/null -w "PY:%{http_code}\n" -H "sec-fetch-site: cross-site" "$DOMAIN/api/sec_py"
curl -sS -o /dev/null -w "GO:%{http_code}\n" -H "sec-fetch-site: cross-site" "$DOMAIN/api/sec_go"
curl -sS -o /dev/null -w "RB:%{http_code}\n" -H "sec-fetch-site: cross-site" "$DOMAIN/api/sec_rb"
```

Uji deteksi SSRF pada engine Python/Go/Ruby (harus membalas HTTP **400** dengan `"safeUrl": false`):
```bash
curl -sS -X POST "$DOMAIN/api/sec_py" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://169.254.169.254/latest/meta-data"}'
```

> **Catatan Build Lokal vs Vercel**:
> - Saat kamu menjalankan `npm run dev` atau `npm run build` di komputer lokal, Next.js hanya menjalankan rute di `app/api/*`.
> - Untuk menjalankan fungsi Rust/Python/Go/Ruby secara lokal bersama Next.js, kamu bisa menggunakan **Vercel CLI** (`npx vercel dev`), atau langsung mengujinya pada Preview/Production Deployment di Vercel di mana seluruh runtime dikompilasi secara otomatis di cloud.

---

## 10. Ensiklopedia Lengkap Environment Variables

Berikut adalah daftar **seluruh 27 variabel** yang tercantum di `.env.example`, lengkap dengan kegunaan, sifat keamanan, contoh format, dan tingkat kewajibannya.

### 10.1 Variabel Publik (`NEXT_PUBLIC_*`) — Disisipkan Saat Build

> **INGAT**: Di Next.js, setiap kali kamu menambah atau mengubah variabel berawalan `NEXT_PUBLIC_*` di Vercel, kamu **WAJIB melakukan Redeploy** agar nilai baru ikut terkompilasi ke bundle browser!

| Nama Variabel | Wajib? | Sumber Nilai | Contoh Format | Kegunaan |
| :--- | :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | **Wajib** | Firebase Project Settings | `AIzaSyB...` | Identitas API proyek Firebase web. |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | **Wajib** | Firebase Project Settings | `alya-app.firebaseapp.com` | Domain popup login Google & Firebase Auth. |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | **Wajib** | Firebase Project Settings | `alya-app` | ID proyek Firestore & endpoint `/api/push`. |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | **Wajib** | Firebase Project Settings | `alya-app.firebasestorage.app` | Bucket default konfigurasi SDK Firebase. |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | **Wajib** | Firebase Project Settings | `123456789012` | Sender ID & issuer verifikasi JWT App Check di server. |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | **Wajib** | Firebase Project Settings | `1:123456789012:web:abc123` | ID Web App & validasi subject (`sub`) App Check. |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Opsional | Firebase Analytics | `G-XXXXXXXXXX` | ID Google Analytics Firebase (boleh kosong). |
| `NEXT_PUBLIC_SUPABASE_URL` | Disarankan | Supabase Settings → API | `https://xxxx.supabase.co` | Endpoint project Supabase Storage. |
| `NEXT_PUBLIC_SUPABASE_KEY` | Disarankan | Supabase Settings → API | `eyJhbGci...` | **Anon / publishable key** (JANGAN service_role!). |
| `NEXT_PUBLIC_SUPABASE_BUCKET` | Disarankan | Supabase Storage | `media` | Nama bucket publik (default `media`). |
| `NEXT_PUBLIC_SITE_URL` | **Wajib (SEO)** | Domain Vercel / Custom | `https://alyaoffcid.my.id` | URL kanonis untuk `next-seo.config.js`, `/sitemap.xml`, `/robots.txt`, OpenGraph, & JSON-LD. |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | **Wajib (SEO)** | Google Search Console | `abc123XYZ...` | Nilai `content` meta tag `google-site-verification`. |
| `NEXT_PUBLIC_BING_SITE_VERIFICATION` | **Wajib (SEO)** | Bing Webmaster Tools | `0123456789ABCDEF...` | Mengisi meta tag `msvalidate.01` sekaligus `/BingSiteAuth.xml`. |
| `NEXT_PUBLIC_APPCHECK_SITE_KEY` | Disarankan | Google reCAPTCHA v3 | `6LeIxAcTAAAA...` | Site Key reCAPTCHA v3 untuk Firebase App Check. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Disarankan | Cloudflare Turnstile | `0x4AAAAAAA...` | Site Key widget Turnstile di form login. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Opsional | `npx web-push generate-vapid-keys` | `BEl62iUYg...` | Kunci publik langganan Web Push browser. |

### 10.2 Variabel Rahasia Server (Private) — Tidak Pernah Dikirim ke Browser

| Nama Variabel | Wajib? | Sumber Nilai | Contoh Format | Kegunaan |
| :--- | :--- | :--- | :--- | :--- |
| `AIO_SECRET` | **Wajib** | Generate sendiri (`openssl rand -base64 48`) | Acak ≥ 32 karakter | Tanda tangan HMAC-SHA256 `/api/aio/media` (juga dipakai stream Donghua OK.ru & fallback backend Rust/Py/Go/Rb). |
| `CHALLENGE_SECRET` | **Wajib** | Generate sendiri (`openssl rand -base64 48`) | Acak ≥ 32 karakter | Penandatanganan tiket Turnstile & kunci HMAC utama backend keamanan Rust, Python, Go, dan Ruby. |
| `APIKEY_KYZZZ` | **Wajib (Dracin & Komik)** | Penyedia Kyzzz | Kunci API Kyzzz | Mengakses katalog, detail, chapter Komik Webtoon, dan episode Dracin Dramabox. |
| `FOUNDER_CODE` | Saat setup awal | Generate sendiri (≥ 16 karakter) | Acak ≥ 16 karakter | Kode klaim akun Founder pertama lewat `/api/founder`. Kosongkan setelah Founder terdaftar! |
| `AIO_APIKEY` | Tidak dipakai lagi | - | Diganti `APIKEY_KYZZZ` | Menjalankan perintah bot `.tt`, `.ig`, `.aio` lewat `/api/aio`. |
| `APIKEY_THERESAV` | Ya (untuk Drakor) | Penyedia Theresav | Kunci API Theresav | Dipakai tab Drakor (`api.theresav.eu/api/drama/drakorku`), dikirim lewat header `x-apikey`, hanya di server. |
| `APIKEY_KYZZZ` (juga dipakai `.amfind`) | Bot + Donghua | kyzzz | Kunci API kyzzz | Menjalankan perintah bot `.amfind` lewat `/api/amfind`. |
| `TURNSTILE_SECRET_KEY` | Jika Turnstile aktif | Cloudflare Turnstile | `0x4AAAAAAA...` | Verifikasi token Turnstile sekali pakai di `/api/challenge`. |
| `APPCHECK_ENFORCE_API` | Setelah App Check stabil | Set manual | `1` (aktif) atau kosong (mati) | Memaksa seluruh `/api/*` menolak request tanpa token App Check RS256 valid. |
| `VAPID_PRIVATE_KEY` | Jika Web Push aktif | `npx web-push generate-vapid-keys` | `UUxI4O8...` | Kunci privat pengirim notifikasi push di `/api/push`. |
| `VAPID_SUBJECT` | Jika Web Push aktif | Email/URL kamu | `mailto:admin@domain.com` | Identitas pengirim sesuai standar protokol Web Push VAPID. |

### 10.3 Contoh Lengkap `.env.local` untuk Pengembangan Lokal

```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=
NEXT_PUBLIC_BING_SITE_VERIFICATION=

NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSy_GANTI_DENGAN_MILIKMU
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=proyekmu.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=proyekmu
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=proyekmu.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789012
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789012:web:abcdef123456
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=G-XXXXXXXXXX

NEXT_PUBLIC_SUPABASE_URL=https://projectrefmu.supabase.co
NEXT_PUBLIC_SUPABASE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
NEXT_PUBLIC_SUPABASE_BUCKET=media

APIKEY_KYZZZ=kunci_kyzzz_kamu
AIO_SECRET=ganti_dengan_hasil_openssl_rand_minimal_32_karakter_1
CHALLENGE_SECRET=ganti_dengan_hasil_openssl_rand_minimal_32_karakter_2
FOUNDER_CODE=ganti_kode_founder_minimal_16_karakter

APIKEY_THERESAV=

NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
NEXT_PUBLIC_APPCHECK_SITE_KEY=
APPCHECK_ENFORCE_API=

NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:emailkamu@gmail.com
```

---

## 11. Upload ke GitHub & Deploy ke Vercel

Bagian ini memandu dari kode proyek sampai online dengan URL publik `https://...vercel.app`.

### 11.1 Membuat Repository GitHub & Push Kode

1. Buka `https://github.com/new`.
2. Isi **Repository name**: `alya-community`.
3. Pilih visibilitas **Private** (sangat direkomendasikan agar struktur internal dan rules tidak dibaca bebas oleh pihak luar).
4. **Jangan** centang *Add a README file* atau *.gitignore* (karena proyek ini sudah memilikinya).
5. Klik **Create repository**.
6. Jalankan perintah berikut di terminal folder proyek kamu:
   ```bash
   git init
   git branch -M main
   git status
   ```
   > **CEK PENTING**: Pastikan `.env.local` **TIDAK MUNCUL** pada output `git status`! Jika muncul, segera pastikan `.env.local` ada di dalam `.gitignore`.
7. Commit dan push ke GitHub:
   ```bash
   git add .
   git commit -m "Initial deploy Alya Community"
   git remote add origin https://github.com/USERNAME_KAMU/alya-community.git
   git push -u origin main
   ```

### 11.2 Import & Konfigurasi Project di Vercel

1. Masuk ke `https://vercel.com/dashboard`.
2. Klik tombol **Add New… → Project**.
3. Pada daftar **Import Git Repository**, cari `alya-community` → klik **Import**.
   - Jika repository tidak terlihat, klik **Adjust GitHub App Permissions** dan beri akses ke repository tersebut.
4. Pada halaman **Configure Project**:
   - **Project Name**: misal `alya-community` (akan menentukan URL `https://alya-community.vercel.app`).
   - **Framework Preset**: biarkan otomatis **Next.js**.
   - **Root Directory**: `./` (biarkan default).
   - **Build and Output Settings**: biarkan default (`next build`).
5. Buka akordeon **Environment Variables**:
   - Masukkan satu per satu semua variabel dari Bagian 10 (atau klik **Import .env** / tempel langsung seluruh isi pasangan `KEY=VALUE` di kotak Key—Vercel otomatis memecahnya menjadi banyak baris!).
   - Pastikan centang **Production**, **Preview**, dan **Development** sesuai kebutuhan (untuk `NEXT_PUBLIC_SITE_URL`, isi URL produksi kamu pada environment **Production**).
6. Klik tombol **Deploy**.

### 11.3 Memantau Proses Build Multi-Runtime di Vercel

Selama proses build (sekitar 1–3 menit untuk build pertama karena kompilasi binary Rust + Go + Next.js):
- Kamu akan melihat Vercel menjalankan `npm install`, `next build`, serta mengompilasi fungsi serverless di `api/sec_rust.rs`, `api/sec_py.py`, `api/sec_go.go`, dan `api/sec_rb.rb`.
- Jika build berhasil, akan muncul layar konfeti **Congratulations!** beserta domain live kamu (contoh: `https://alya-community.vercel.app`).

### 11.4 Tiga Hal WAJIB Segera Setelah Deploy Pertama Selesai

Jangan langsung menutup dashboard! Lakukan 3 sinkronisasi domain berikut:

1. **Sinkronkan `NEXT_PUBLIC_SITE_URL`**:
   - Jika saat deploy pertama kamu belum tahu pasti nama domain `.vercel.app` yang didapat, buka **Vercel → Project Settings → Environment Variables**.
   - Update `NEXT_PUBLIC_SITE_URL` menjadi URL asli kamu tanpa garis miring di akhir (contoh: `https://alyaoffcid.my.id`).
2. **Daftarkan Domain ke Firebase Authorized Domains**:
   - Buka **Firebase Console → Build → Authentication → Settings → Authorized domains → Add domain**.
   - Tambahkan `alyaoffcid.my.id` (tanpa `https://`).
3. **Daftarkan Domain ke Google Cloud API Key, reCAPTCHA v3, & Cloudflare Turnstile**:
   - Jika sudah mengaktifkan ketiganya, tambahkan domain Vercel kamu agar login Google, App Check, dan Turnstile berjalan mulus.
4. **Klaim Akun Founder Pertama**:
   - Buka website live kamu, daftar/masuk memakai akun utama kamu, lalu klaim hak **Founder** memakai `FOUNDER_CODE`.
   - Setelah sukses menjadi Founder, buka tab profil/admin sekali agar migrasi dokumen privat berjalan, lalu hapus `FOUNDER_CODE` dari Vercel Environment Variables dan klik **Redeploy**.


---

## 12. Setup Custom Domain, HTTPS, & Vercel Firewall

Bagian ini opsional jika kamu tetap memakai `*.vercel.app`, tetapi **sangat disarankan** jika kamu ingin domain sendiri (misalnya `alyacommunity.com` atau `alyacommunity.my.id`) agar lebih mudah diingat dan lebih dipercaya Google/Bing.

### 12.1 Menghubungkan Custom Domain ke Vercel

1. Beli domain di registrar pilihanmu (Cloudflare Registrar, Namecheap, Niagahoster, Rumahweb, DomaiNesia, dll.).
2. Di **Vercel Dashboard → Project → Settings → Domains**, ketik domain kamu (misalnya `alyacommunity.com`) → klik **Add**.
3. Vercel akan memberi instruksi DNS:
   - Untuk apex domain (`alyacommunity.com`): buat **A Record** `@` → `76.76.21.21` (atau nilai IP terbaru yang ditampilkan dashboard Vercel).
   - Untuk subdomain `www`: buat **CNAME Record** `www` → `cname.vercel-dns.com`.
4. Tunggu propagasi DNS (5 menit – 1 jam). Vercel otomatis menerbitkan sertifikat SSL/TLS gratis dari Let's Encrypt dan mengaktifkan **HSTS** (`max-age=63072000; includeSubDomains; preload`) sesuai `next.config.js`.
5. Setelah domain aktif, update `NEXT_PUBLIC_SITE_URL` di Vercel menjadi `https://alyacommunity.com`, tambahkan ke Firebase Authorized Domains, reCAPTCHA v3, Turnstile, Google Cloud API Key restrictions, lalu **Redeploy**.

### 12.2 Mengaktifkan Vercel Firewall (Perlindungan Anti-DDoS & Bot Level Edge)

Pembatas laju di `lib/server/guard.mjs` bekerja per instance serverless. Untuk perlindungan global yang tahan terhadap serangan trafik besar:
1. Buka **Vercel Dashboard → Project → Firewall**.
2. Aktifkan **Attack Challenge Mode** bila sewaktu-waktu terjadi lonjakan trafik spam/bot.
3. Buat custom rule untuk rute sensitif:
   - Target path: `/api/founder`, `/api/challenge`, `/api/push`
   - Aksi: **Rate Limit** (misal maks 20 request per menit per IP) atau **Challenge**.

---

## 13. Setup SEO, Google Search Console, Bing Webmaster Tools, Sitemap, & AI Discoverability

Website ini sudah dilengkapi arsitektur SEO modern dan ramah crawler AI. Berikut peta komponen yang sudah terpasang dan cara mendaftarkannya ke mesin pencari.

### 13.1 Komponen SEO yang Sudah Aktif Otomatis di Kode

| File | URL Publik | Fungsi |
| :--- | :--- | :--- |
| `next-seo.config.js` | (Terintegrasi di `app/layout.js`) | Mengatur `<title>`, `<meta name="description">`, `<link rel="canonical">`, OpenGraph (`og:title`, `og:description`, `og:image`, `og:locale`, `og:site_name`), Twitter Card (`summary_large_image`), serta meta tag verifikasi Google & Bing. |
| `lib/seo.js` | (Terintegrasi di `app/layout.js`) | Resolver domain dinamis (`NEXT_PUBLIC_SITE_URL` → `APP_URL` → `VERCEL_PROJECT_PRODUCTION_URL` → `VERCEL_URL`) dan generator **Schema.org JSON-LD** (`WebSite`, `WebApplication`, dan `Organization`). |
| `app/sitemap.js` | `/sitemap.xml` | Peta situs XML dinamis berisi halaman utama, tab Anime, Dracin, Komik, Chat, dan `/llms.txt` dengan `lastmod`, `changefreq`, dan `priority`. |
| `app/robots.js` | `/robots.txt` | Mengizinkan pengindeksan oleh **Googlebot**, **Bingbot**, **GPTBot**, **OAI-SearchBot**, **ChatGPT-User**, **ClaudeBot**, **PerplexityBot**, **Google-Extended**, dan **Applebot-Extended**, sambil melarang pengindeksan `/api/` dan menunjuk langsung ke `/sitemap.xml`. |
| `app/BingSiteAuth.xml/route.js` | `/BingSiteAuth.xml` | Verifikasi alternatif berbasis file XML untuk Bing Webmaster Tools secara dinamis dari `NEXT_PUBLIC_BING_SITE_VERIFICATION`. |
| `public/llms.txt` | `/llms.txt` | Ringkasan terstruktur dalam format standar **llms.txt** agar mesin pencari AI (ChatGPT Search, Perplexity, Claude, Gemini, Copilot) memahami fungsi, fitur, bahasa, dan halaman penting Alya Community secara akurat. |

### 13.2 Cara Daftar & Verifikasi Google Search Console

1. Buka `https://search.google.com/search-console` dan login dengan akun Google kamu.
2. Klik **Add property** (Tambah properti).
3. Pilih kolom sebelah kanan: **URL prefix** (Awalan URL) → masukkan URL persis situs kamu (contoh: `https://alyaoffcid.my.id`) → klik **Continue**.
   *(Catatan: Jika kamu memakai custom domain dan mengelola DNS di Cloudflare/registrar, kamu juga boleh memilih metode **Domain** di sebelah kiri menggunakan DNS TXT record).*
4. Pada daftar metode verifikasi, pilih **HTML tag**.
5. Google akan menampilkan tag seperti ini:
   ```html
   <meta name="google-site-verification" content="KODE_PANJANG_DARI_GOOGLE" />
   ```
6. **Salin HANYA isi di dalam `content="..."`** (`KODE_PANJANG_DARI_GOOGLE`), jangan salin seluruh tag `<meta>`!
7. Buka **Vercel Dashboard → Project → Settings → Environment Variables**:
   - Tambahkan `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` = `KODE_PANJANG_DARI_GOOGLE`.
   - Pastikan `NEXT_PUBLIC_SITE_URL` sudah diisi URL situs kamu.
8. Buka tab **Deployments** di Vercel → klik titik tiga (⋮) pada deployment terbaru → klik **Redeploy** dan tunggu selesai.
9. Kembali ke Google Search Console → klik tombol **Verify**.
10. **Kirim Sitemap**:
    - Di menu kiri Google Search Console, klik **Sitemaps**.
    - Pada kolom *Add a new sitemap*, ketik `sitemap.xml` → klik **Submit**.
    - Tunggu beberapa saat sampai status berubah menjadi **Success** (Berhasil).
11. **Minta Pengindeksan Instan**:
    - Klik kolom **Inspect any URL** di bagian paling atas Google Search Console.
    - Tempel URL beranda situs kamu → tekan Enter → klik **Request Indexing**.

### 13.3 Cara Daftar & Verifikasi Bing Webmaster Tools (Juga Mendukung ChatGPT Search & Copilot!)

Bing Index adalah salah satu sumber pencarian utama yang digunakan oleh **Bing**, **Microsoft Copilot**, **DuckDuckGo**, **Yahoo**, dan **ChatGPT Search**. Mendaftarkan situs ke Bing mempercepat penyebaran situs kamu ke ekosistem AI!

1. Buka `https://www.bing.com/webmasters` dan login (bisa memakai akun Microsoft, Google, atau Facebook).
2. **Cara Cepat (Impor dari Google Search Console)**:
   - Jika langkah 13.2 sudah terverifikasi, kamu cukup klik **Import** di bawah *Import your sites from GSC* → pilih properti kamu → otomatis terverifikasi dan sitemap langsung terimpor!
3. **Cara Manual (Meta Tag / XML)**:
   - Pilih **Add your site manually** → masukkan `https://alyaoffcid.my.id` → klik **Add**.
   - Pilih metode **HTML Meta Tag** → salin **HANYA nilai `content="..."`** dari tag `<meta name="msvalidate.01" content="KODE_BING_KAMU" />`.
   - Buka **Vercel → Settings → Environment Variables**, isi `NEXT_PUBLIC_BING_SITE_VERIFICATION` = `KODE_BING_KAMU`, lalu **Redeploy**.
   - Kode tersebut otomatis mengaktifkan **dua metode sekaligus**:
     - `<meta name="msvalidate.01" content="..." />` di `<head>`
     - File `/BingSiteAuth.xml`
   - Kembali ke Bing Webmaster Tools → klik **Verify**.
4. **Kirim Sitemap di Bing**:
   - Di sidebar kiri Bing Webmaster Tools, buka **Sitemaps → Submit sitemap**.
   - Masukkan `https://alyaoffcid.my.id/sitemap.xml` → klik **Submit**.
5. **URL Submission**:
   - Buka menu **URL Submission** → masukkan URL beranda dan halaman penting kamu agar Bingbot segera merayapi situs.

### 13.4 Verifikasi Rich Results, OpenGraph, & Crawler AI

Setelah deploy selesai, lakukan 4 pengecekan gratis ini untuk memastikan semua meta tag dibaca sempurna:

1. **Cek Endpoint SEO Secara Langsung di Browser / Terminal**:
   ```bash
   DOMAIN="https://namaprojek.vercel.app"
   curl -sS "$DOMAIN/robots.txt"
   curl -sS "$DOMAIN/sitemap.xml"
   curl -sS "$DOMAIN/llms.txt"
   curl -sS "$DOMAIN/BingSiteAuth.xml"
   ```
2. **Google Rich Results Test**:
   - Kunjungi `https://search.google.com/test/rich-results` → masukkan URL situs kamu → pastikan JSON-LD (`WebSite`, `WebApplication`, `Organization`) terdeteksi tanpa error.
3. **Preview Kartu Share Media Sosial (OpenGraph & Twitter)**:
   - Bagikan link situs ke WhatsApp / Discord / Telegram atau uji di `https://www.opengraph.xyz` untuk memastikan judul, deskripsi, dan ikon 512×512 tampil rapi.
4. **Tips Agar Website Makin Dikenal di Pencarian & AI**:
   - Konsisten gunakan **satu domain kanonis** (`NEXT_PUBLIC_SITE_URL`) di seluruh profil media sosial (TikTok, Instagram, YouTube, Discord, GitHub).
   - Perbarui `public/llms.txt` setiap kali kamu menambahkan fitur besar baru agar crawler AI selalu menyimpan informasi paling mutakhir.
   - Jangan ubah `robots.js` menjadi `disallow: "/"` saat situs sudah siap publik.

---

## 14. Verifikasi, Pengujian Otomatis, & Audit Keamanan Pasca-Deploy

### 14.1 Menjalankan Suite Unit Test Lokal

Jalankan seluruh pengujian otomatis sebelum setiap kali push ke GitHub:

```bash
npm test
```

Atau jalankan pengujian spesifik untuk modul Dracin, Komik, AIO, Challenge, Push, dan Security Guard:

```bash
node --test \
  tests/dracin.test.mjs \
  tests/dracin-route.test.mjs \
  tests/security-and-dracin.test.mjs \
  tests/aio.test.mjs \
  tests/aio-media.test.mjs \
  tests/aio-sign.test.mjs \
  tests/challenge.test.mjs \
  tests/komik.test.mjs \
  tests/poster.test.mjs \
  tests/push.test.mjs
```

Uji modul Python backend secara lokal:

```bash
python3 -c "import importlib.util; s=importlib.util.spec_from_file_location('sec_py','api/sec_py.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); assert m.is_safe_https_url('https://example.com/a.jpg') and not m.is_safe_https_url('https://127.0.0.1/a'); print('OK')"
```

### 14.2 Audit Header & Proteksi Keamanan di Production

Jalankan perintah berikut pada domain live kamu untuk memastikan seluruh pengaman bekerja:

```bash
DOMAIN="https://namaprojek.vercel.app"

curl -sSI "$DOMAIN" | grep -iE "content-security-policy|strict-transport-security|x-frame-options|x-content-type-options|referrer-policy|permissions-policy"

curl -sS -o /dev/null -w "Cross-Site /api/ip (harus 403): %{http_code}\n" \
  -H "sec-fetch-site: cross-site" "$DOMAIN/api/ip"

curl -sS -o /dev/null -w "Origin Asing /api/dracin (harus 403): %{http_code}\n" \
  -H "Origin: https://evil.example" "$DOMAIN/api/dracin?action=home"

curl -sS -o /dev/null -w "SSRF Loopback /api/dracin/img (harus 400): %{http_code}\n" \
  "$DOMAIN/api/dracin/img?u=https://127.0.0.1/secret"

curl -sS -o /dev/null -w "SSRF Metadata /api/dracin/img (harus 400): %{http_code}\n" \
  "$DOMAIN/api/dracin/img?u=https://169.254.169.254/latest/meta-data"

curl -sS -o /dev/null -w "Metode DELETE /api/ip (harus 405): %{http_code}\n" \
  -X DELETE "$DOMAIN/api/ip"

curl -sS -o /dev/null -w "Path Traversal /api/ip (harus 400): %{http_code}\n" \
  "$DOMAIN/api/ip?x=../../etc/passwd"
```

Hasil yang benar:
- `Cross-Site` → `403`
- `Origin Asing` → `403`
- `SSRF Loopback` → `400`
- `SSRF Metadata` → `400`
- `Metode DELETE` → `405`
- `Path Traversal` → `400`

### 14.3 Verifikasi Fungsional UI (Mode Terang & Mode Gelap)

1. Buka aplikasi di HP dan Desktop, uji **Mode Terang** dan **Mode Gelap**:
   - **Tab Beranda & Chat**: pesan terkirim real-time, reply, emoji, mention, upload foto/GIF/video (via Supabase).
   - **Tab Dracin**:
     - Pastikan teks judul `Dracin`, `Temukan drama`, kolom pencarian, tombol `Cari`, serta tombol filter `Kategori`, `Peringkat`, dan `Baru Tayang` terbaca tajam dan kontras baik di Mode Terang maupun Mode Gelap.
     - Pastikan poster drama tampil (tidak semuanya jatuh ke kotak `DRAMA`), klik salah satu drama untuk cek halaman Detail + daftar episode, lalu tekan **Mulai menonton** untuk cek pemutar video vertikal.
   - **Tab Anime**: cek katalog, jadwal harian, genre, pencarian, dan pemutar episode.
   - **Tab Komik**: cek katalog Webtoon, jadwal hari, pencarian, dan pembaca chapter vertikal.
   - **Tab Status & Timeline**: unggah story, cek like, komentar, dan daftar penonton.

---

## 15. Manajemen Operasional, Rotasi Kunci Rahasia, & Pemeliharaan Berkala

### 15.1 Prosedur Rotasi Kunci Rahasia Jika Diduga Bocor

Jika sewaktu-waktu ada kunci yang pernah terlihat di screenshot, chat, atau file zip yang dibagikan ke orang lain:

| Kunci yang Bocor | Dampak & Cara Rotasi |
| :--- | :--- |
| `APIKEY_KYZZZ`, `AIO_APIKEY` | Segera minta regenerasi kunci baru dari penyedia, perbarui di Vercel Environment Variables, lalu Redeploy. |
| `AIO_SECRET` | Generate baru (`openssl rand -base64 48`), perbarui di Vercel, lalu Redeploy. *(Catatan: tautan media bertanda tangan pada pesan lama sebelum rotasi akan berhenti berlaku dan perlu dipanggil ulang).* |
| `CHALLENGE_SECRET` | Generate baru (`openssl rand -base64 48`), perbarui di Vercel, lalu Redeploy. Tiket challenge lama kedaluwarsa otomatis dalam 2 menit. |
| `FOUNDER_CODE` | Hapus dari Vercel segera setelah Founder utama terdaftar, atau ganti dengan string acak ≥ 16 karakter baru. |
| `VAPID_PRIVATE_KEY` | Jalankan `npx web-push generate-vapid-keys`, perbarui `NEXT_PUBLIC_VAPID_PUBLIC_KEY` dan `VAPID_PRIVATE_KEY`, Redeploy. Anggota perlu mematikan lalu menyalakan ulang toggle Notifikasi sekali. |
| `TURNSTILE_SECRET_KEY` | Klik **Rotate secret** di dashboard Cloudflare Turnstile, perbarui di Vercel, lalu Redeploy. |

### 15.2 Kebiasaan Perawatan Bulanan

1. **Periksa Kuota Gratis**:
   - **Firebase Console → Usage and billing**: pantau Firestore Reads/Writes/Deletes (paket gratis: 50.000 reads, 20.000 writes, 20.000 deletes per hari).
   - **Supabase → Organization Settings → Usage**: pantau pemakaian 1 GB storage dan bandwidth keluar. Hapus file video lama yang tidak terpakai jika mendekati batas.
   - **Vercel → Usage**: pantau pemakaian Bandwidth dan Function Invocations.
2. **Periksa Search Console**:
   - Buka **Google Search Console → Pages** dan **Bing Webmaster Tools → Site Explorer** sebulan sekali untuk melihat apakah ada halaman error `4xx`/`5xx` atau peringatan pengindeksan.
3. **Pembaruan Dependensi**:
   - Cek keamanan paket secara berkala dengan `npm audit` (atau `bun audit` jika memakai Bun) dan perbarui paket minor secara aman.

---

## 16. Ensiklopedia Troubleshooting (Masalah Umum & Solusinya)

### 16.1 Masalah Login & Firebase

| Gejala / Error | Penyebab Utama | Solusi Pasti |
| :--- | :--- | :--- |
| `auth/unauthorized-domain` saat klik Login Google | Domain Vercel atau custom domain belum didaftarkan di Firebase Auth. | Buka **Firebase Console → Authentication → Settings → Authorized domains** → tambahkan domain kamu (tanpa `https://`). |
| `Missing or insufficient permissions` saat membuka chat / profil | Firestore Rules dari `firestore.txt` belum di-publish, atau akun sedang diblokir (`banned`), atau App Check di-enforce tanpa site key. | Publish ulang `firestore.txt` di Firebase Console → Firestore → Rules. Pastikan `NEXT_PUBLIC_APPCHECK_SITE_KEY` terisi jika App Check sudah di-enforce. |
| Upload foto/video berhasil ke Supabase tapi gagal terkirim di chat/story | Project Ref Supabase di `firestore.txt` baris 50–51 masih memakai ref lama (`xwgjkrgonyrqfrlbrrzn`). | Ganti `xwgjkrgonyrqfrlbrrzn` di `firestore.txt` dengan Project Ref Supabase kamu sendiri, lalu klik **Publish** ulang di Firebase Console. |
| `Firebase: Error (auth/invalid-api-key)` | `NEXT_PUBLIC_FIREBASE_API_KEY` kosong, salah salin, atau lupa Redeploy setelah menambahkan env di Vercel. | Periksa ejaan variabel di Vercel → **Redeploy** (jangan hanya save tanpa redeploy!). |
| `Verifikasi perangkat (App Check) gagal` (HTTP 401) | `APPCHECK_ENFORCE_API=1` dinyalakan padahal domain belum terdaftar di reCAPTCHA v3, atau debug token localhost belum didaftarkan. | Tambahkan domain ke reCAPTCHA v3 Admin Console, atau matikan sementara `APPCHECK_ENFORCE_API` sampai metrik App Check 100% hijau. |
| `Challenge belum dikonfigurasi di server` (HTTP 500) | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` terisi, tetapi `TURNSTILE_SECRET_KEY` atau `CHALLENGE_SECRET` masih kosong di Vercel. | Isi kedua variabel server tersebut di Vercel (atau kosongkan `NEXT_PUBLIC_TURNSTILE_SITE_KEY` jika belum memakai Turnstile), lalu Redeploy. |
| Klaim Founder selalu gagal | `FOUNDER_CODE` kosong, panjangnya kurang dari 16 karakter, atau `config/community` sudah memiliki Founder. | Pastikan `FOUNDER_CODE` minimal 16 karakter di env Vercel dan Redeploy. Jika Founder sudah ada, ubah role lewat panel admin Founder. |

### 16.2 Masalah Supabase Storage

| Gejala / Error | Penyebab Utama | Solusi Pasti |
| :--- | :--- | :--- |
| Upload video/GIF gagal dengan HTTP `403` / `row-level security policy` | Policy SQL `"media upload anon"` belum dijalankan di SQL Editor Supabase. | Jalankan ulang seluruh blok SQL di [Bagian 5.2](#52-membuat-bucket-media--policy-upload-via-sql-editor). |
| Upload gagal dengan HTTP `413` / `Payload too large` | File melebihi batas 40 MB (`file_size_limit`) atau tipe MIME tidak diizinkan (misal `.mkv`). | Kompres video di bawah 40 MB dan gunakan format `.mp4` atau `.webm`. |
| Tombol upload video/GIF tidak aktif | `NEXT_PUBLIC_SUPABASE_URL` atau `NEXT_PUBLIC_SUPABASE_KEY` masih kosong saat build. | Isi kedua env Supabase di Vercel, lalu **Redeploy**. |

### 16.3 Masalah Dracin, Komik, Anime, & Bot

| Gejala / Error | Penyebab Utama | Solusi Pasti |
| :--- | :--- | :--- |
| `APIKEY_KYZZZ belum diatur pada environment server` | Variabel `APIKEY_KYZZZ` belum diisi di Vercel atau `.env.local`. | Tambahkan `APIKEY_KYZZZ` di Vercel Environment Variables lalu Redeploy. |
| Poster Dracin masih gagal di sebagian judul | Sumber CDN upstream sedang timeout sementara atau URL cover sudah kedaluwarsa dari penyedia. | Cek Network tab pada `/api/dracin/img?u=...`. Pastikan `AIO_SECRET` dan `APIKEY_KYZZZ` aktif; refresh katalog untuk mengambil URL poster terbaru. |
| Stream Donghua error HTTP 500 | `AIO_SECRET` belum diisi atau panjangnya kurang dari 32 karakter. | Generate kunci ≥ 32 karakter dan isi ke `AIO_SECRET` di Vercel lalu Redeploy. |
| Perintah `.dl` / `.amfind` membalas env belum diisi | `APIKEY_KYZZZ` belum ditambahkan di Vercel. | Tambahkan kunci API yang sesuai di Vercel Environment Variables lalu Redeploy. |
| HTTP `429 Terlalu banyak permintaan` | Terkena pembatas laju (`limiter`) karena refresh terlalu cepat berulang kali. | Tunggu 30–60 detik sesuai header `Retry-After` lalu coba lagi. |

### 16.4 Masalah Deployment Vercel & Multi-Bahasa Backend

| Gejala / Error | Penyebab Utama | Solusi Pasti |
| :--- | :--- | :--- |
| Build Vercel gagal di `api/sec_rust.rs` | Kesalahan format `Cargo.toml` atau timeout download crate pertama kali. | Pastikan `Cargo.toml` dan `api/sec_rust.rs` tidak dimodifikasi sembarangan, lalu klik **Redeploy** (tanpa cache jika perlu). |
| `/api/sec_rust`, `/api/sec_py`, `/api/sec_go`, `/api/sec_rb` membalas `404` di `npm run dev` lokal | `npm run dev` hanya menjalankan Next.js (`app/api/*`), bukan Vercel multi-language runtime (`api/*`). | Ini perilaku normal di lokal. Uji endpoint tersebut di **Vercel Preview/Production** atau gunakan `npx vercel dev`. |
| Perubahan `NEXT_PUBLIC_*` tidak berubah di website | Variabel `NEXT_PUBLIC_*` dibaca saat build, bukan saat runtime. | Selalu lakukan **Redeploy** setiap selesai mengubah variabel `NEXT_PUBLIC_*` di Vercel. |

### 16.5 Masalah SEO, Search Console, & Sitemap

| Gejala / Error | Penyebab Utama | Solusi Pasti |
| :--- | :--- | :--- |
| Google Search Console gagal memverifikasi HTML tag | Memasukkan seluruh `<meta ...>` ke env (seharusnya hanya isi `content="..."`) atau lupa Redeploy. | Pastikan `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` hanya berisi kode verifikasi saja (tanpa `<meta>`), lalu Redeploy dan cek lewat *View Page Source*. |
| `/BingSiteAuth.xml` membalas `404` | `NEXT_PUBLIC_BING_SITE_VERIFICATION` belum diisi atau berisi karakter selain huruf/angka/`_`/`-`. | Isi kode verifikasi Bing persis seperti dari Bing Webmaster Tools lalu Redeploy. |
| URL di `/sitemap.xml` masih memakai domain lama/default | `NEXT_PUBLIC_SITE_URL` belum diisi dengan domain produksi kamu. | Isi `NEXT_PUBLIC_SITE_URL=https://domainkamu.vercel.app` di Vercel (tanpa garis miring di akhir) lalu Redeploy. |
| Website belum muncul di Google sehari setelah submit | Google butuh waktu 2–14 hari untuk merayapi dan mengindeks domain baru. | Pastikan `robots.txt` mengizinkan `/`, sitemap berstatus **Success**, gunakan **Request Indexing**, dan bagikan tautan situs di media sosial agar sinyal crawling meningkat. |

---

## 17. Checklist Final Go-Live

Gunakan daftar periksa ini sebelum mengumumkan Alya Community ke publik:

- [ ] **Akun & Repo**: Repository GitHub bersifat **Private** dan `.env.local` tidak ikut ter-commit.
- [ ] **Firebase Auth**: Email/Password & Google aktif; **Email enumeration protection** aktif; domain Vercel + custom domain sudah masuk **Authorized domains**.
- [ ] **Firebase Firestore**: Database dibuat di region Asia Tenggara (`asia-southeast1` / `asia-southeast2`); seluruh isi `firestore.txt` sudah diganti Project Ref Supabase kamu dan di-**Publish**; 3 simulasi **Rules Playground** ditolak sesuai standar keamanan.
- [ ] **Google Cloud Credentials**: Firebase Browser API Key sudah dibatasi dengan **Website (HTTP referrer) restrictions** khusus domain kamu.
- [ ] **Supabase Storage**: Bucket `media` berstatus **Public**, batas 40 MB, MIME terbatas gambar/video, policy `"media upload anon"` hanya untuk `INSERT` (tanpa update/delete), hanya memakai **anon/publishable key**.
- [ ] **Secret Server di Vercel**: `AIO_SECRET` (≥ 32 karakter), `CHALLENGE_SECRET` (≥ 32 karakter), dan `APIKEY_KYZZZ` sudah diisi nilai kuat dan unik.
- [ ] **Akun Founder**: Sudah login & klaim Founder pertama kali, lalu `FOUNDER_CODE` sudah dihapus/dikosongkan di Vercel setelah selesai.
- [ ] **Anti-Bot & App Check**: Cloudflare Turnstile (opsional tapi disarankan) aktif; Firebase App Check reCAPTCHA v3 aktif dan di-**Enforce** setelah metrik verified mendekati 100%.
- [ ] **Web Push (Opsional)**: Kunci VAPID sudah dibuat dan diisi; diuji pada Android/Desktop/iOS PWA.
- [ ] **Multi-Language Security Backend**: Build Vercel sukses; `/api/sec_rust`, `/api/sec_py`, `/api/sec_go`, dan `/api/sec_rb` membalas `200 OK` saat GET same-origin dan `403` saat `sec-fetch-site: cross-site`.
- [ ] **UI & Media**: Mode Gelap & Mode Terang pada Dracin, Anime, Komik, Chat, dan Story tampil tajam; poster Dracin tampil normal.
- [ ] **SEO & AI Discoverability**: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, dan `NEXT_PUBLIC_BING_SITE_VERIFICATION` sudah diisi & di-redeploy; Google Search Console & Bing Webmaster Tools berstatus **Verified**; `/sitemap.xml` sudah disubmit; `/robots.txt` dan `/llms.txt` dapat diakses publik.