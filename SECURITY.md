# Arsitektur Keamanan & Checklist Deploy — Alya Community (V3)

Dokumen ini merangkum peningkatan keamanan menyeluruh (Anti-DDoS, Anti-Dump, Anti-Brute-Force, Anti-Deface, dan perlindungan backend/database/storage).

## 1. Lapisan Pertahanan yang Sudah Aktif di Kode

- **Edge WAF & Anti-DDoS (`/middleware.js`, `/lib/server/waf.mjs`, `/lib/server/guard.mjs`)**
  - Pemblokiran pola serangan SQLi, XSS, SSTI, Command Injection, Path Traversal, JNDI, Prototype Pollution, dan CRLF.
  - Pemblokiran probe deface/file sensitif (`.env`, `.git`, `wp-admin`, `xmlrpc.php`, `firestore.txt`, `package.json`, serta artefak laporan audit di `/assets/aistudio/*.pdf|json|txt`).
  - Pemblokiran scanner otomatis (`sqlmap`, `nikto`, `nuclei`, `hydra`, `ffuf`, `gobuster`, dll.).
  - **Progressive Strike Jail**: IP yang berulang kali mengirim serangan atau memicu spam otomatis diblokir sementara (5 menit → 30 menit → 2 jam) dan mendukung daftar blokir permanen lewat `SECURITY_BLOCKED_IPS`.
  - **Distributed Rate Limit (Opsional, Sangat Disarankan di Produksi)**: Isi `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN` agar batas laju dan strike jail sinkron lintas seluruh instance serverless Vercel.
- **Anti-Dump Firestore (`/firestore.rules` & `/firestore.txt`)**
  - Seluruh pembacaan data komunitas mewajibkan akun dengan **`email_verified == true`** dan profil member aktif (`member()`). Akun baru yang belum memverifikasi email tidak dapat membaca satu dokumen pun (menutup H-01).
  - Semua query `list` dibatasi **`request.query.limit <= N`** (anti full-collection dump). Koleksi sensitif (`fragments`, `usernames`, `config`, `bans`) tidak bisa di-list oleh member biasa.
  - Daftar UID staf/founder dipisahkan ke **`config/staff`** (hanya bisa dibaca oleh staf/founder) dan mendukung Firebase Custom Claims (`founder: true`, `role`) (menutup H-02).
  - Aturan catch-all `match /{document=**} { allow read, write: if false; }`.
- **Media Privat & Upload Terautentikasi (`/app/api/media/*`, `/lib/server/media.mjs`)**
  - Kunci upload Supabase tidak lagi dikirim ke browser. Seluruh upload melewati `/api/media/upload` yang memverifikasi **Firebase ID Token (`RS256` JWKS) + `email_verified`**, memeriksa **magic bytes** biner file (menolak SVG/HTML/ekstensi palsu), dan mengunggah dengan `SUPABASE_SERVICE_ROLE_KEY` ke bucket privat `media` (menutup M-01 & M-02).
  - Media disajikan melalui `/api/media/file` dengan tanda tangan HMAC-SHA256 berbatas waktu, anti-hotlink lintas situs, dan header `Content-Security-Policy: default-src 'none'; sandbox`.
- **Anti-Brute-Force & Penguatan Pendaftaran (`/app/api/auth/guard/route.js`, `/app/api/founder/route.js`)**
  - Pendaftaran akun baru mewajibkan kata sandi kuat (minimal 10 karakter, kombinasi huruf + angka, menolak daftar sandi umum seperti `123456`), wajib Turnstile ketika aktif, mendukung mode undangan (`INVITE_CODE`), dan membatasi pendaftaran per IP (menutup M-03).
  - Penguncian login progresif per kombinasi IP dan hash email.
  - `/api/founder` mewajibkan Firebase ID Token terverifikasi, tiket Turnstile wajib saat `TURNSTILE_SECRET_KEY` aktif, dan kunci brute-force progresif.
- **Anti-Deface & Hardening Route Lainnya**
  - Sanitasi `uiCss` di `app/layout.js` dan `lib/chat.js` (memblokir `@import`, `url(...)`, `expression(...)`, `</style>`, `<script>`).
  - Pembatasan allowlist host pada `/api/dracin/img` dan redirect cover bilibili di `/api/music` (menutup celah open proxy & open redirect).
  - Endpoint `/api/music?action=diag` dinonaktifkan secara default dan hanya terbuka untuk staf terautentikasi jika `MUSIC_DIAG=1`.
  - Verifikasi kriptografis Firebase ID Token pada `/api/push`.

## 2. Langkah Wajib di Dashboard Eksternal (Harus Dilakukan Admin)

1. **Publish Firestore Rules Baru**
   - Salin isi `/firestore.rules` (identik dengan `/firestore.txt`) ke **Firebase Console → Firestore Database → Rules → Publish**.
   - Pindahkan `founderUid` / `founderUids` dari `config/community` ke dokumen `config/staff` (dan hapus field `founderUid` / `founderUids` dari `config/community` setelah migrasi atau set Firebase Custom Claims `{ founder: true, role: "founder" }` lewat Firebase Admin SDK).
2. **Jalankan SQL Hardening di Supabase**
   - Jalankan `/supabase-storage-security.sql` di **Supabase Dashboard → SQL Editor**.
   - Pastikan `SUPABASE_SERVICE_ROLE_KEY` dan `MEDIA_SIGNING_SECRET` diisi di Vercel Environment Variables, dan **hapus** `NEXT_PUBLIC_SUPABASE_KEY`.
3. **Aktifkan Proteksi di Firebase Console**
   - **Authentication → Settings → User actions**: aktifkan **Email enumeration protection** dan atur **Password Policy** minimal 10 karakter.
   - **App Check**: aktifkan **Enforcement** untuk Cloud Firestore dan Authentication, serta set `APPCHECK_ENFORCE_API=1` dan `NEXT_PUBLIC_APPCHECK_SITE_KEY` di Vercel.
   - **Cloudflare Turnstile**: isi `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, dan `CHALLENGE_SECRET` (string acak 32+ byte).
4. **Aktifkan Distributed Rate Limit & Firewall Edge**
   - Buat database gratis di **Upstash Redis** lalu isi `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN` di Vercel.
   - Di **Vercel Dashboard → Firewall / Attack Challenge Mode**, aktifkan proteksi DDoS L7 untuk domain `www.alyaoffcid.my.id`.
5. **Rotasi Rahasia & Kebersihan File**
   - Rotasi `FOUNDER_CODE`, `APIKEY_KYZZZ`, `SUPABASE_SERVICE_ROLE_KEY`, dan `VAPID_PRIVATE_KEY` jika pernah dibagikan atau dipakai saat pengujian.
   - Jangan deploy file laporan audit/dump (`public/assets/aistudio/*.pdf`, `*.json`) ke server produksi.