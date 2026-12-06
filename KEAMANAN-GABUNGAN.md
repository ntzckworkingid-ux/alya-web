# Penggabungan keamanan alya-website ke wayu136

Dasar proyek: **wayu136** (gacha kartu + item, banner tahun baru, semua fitur terbaru). Yang dipindahkan dari **alya-website**:

## Berkas keamanan yang dibawa
- `middleware.js` + `lib/server/waf.mjs`: WAF edge, jail bertahap, blokir scanner dan berkas sensitif.
- `lib/server/guard.mjs`, `lib/server/firebase-auth.mjs`: verifikasi ID Token Firebase di server, rate limit terdistribusi (Upstash, opsional).
- `app/api/auth/guard`: kunci login progresif, sandi kuat, kode undangan.
- `app/api/media/{upload,file,sign}` + `lib/server/media.mjs`: upload lewat server, media privat bertanda tangan. Kunci Supabase tidak lagi dikirim ke browser.
- `app/api/{founder,push,alya-ai,music,dracin/img,anime}/route.js`: wajib token terverifikasi, allowlist host, `music?action=diag` dimatikan.
- `components/Chat.js`, `lib/chat.js`, `lib/setting.js`, `lib/anime-social.js`, `app/layout.js`: gerbang verifikasi email, sanitasi `uiCss`, semua query dibatasi `.limit()`.
- `firestore.txt` = `firestore.rules`, `supabase-storage-security.sql`, `tests/security-hardening.test.mjs`, `SECURITY.md`, `SUPABASE-SETUP.md`.

## Yang disesuaikan supaya gacha tetap jalan
- `firestore.txt`: rules gacha (`gachaState`, `gachaCards`, `users/{uid}/cards`, `config/gacha`, hadiah item `src:'gacha'` di inventory) ditulis ulang dengan helper rules baru (`isSelf`, `member`, `bounded`). Logika tiket, koin, dan pity tidak diubah.
- `gacha/gacha.js`: `gachaCards` dan `cards` kini `.limit(300)` karena rules baru menolak list tanpa batas.
- `lib/chat.js`: versi keamanan alya + semua sambungan gacha (banner, panel founder tab Kartu, `cardImage`, `gacha.start()`).

## Sengaja tidak dibawa
- `public/assets/aistudio/dump_users_*.json` dan `laporan-alya-*.pdf` (berisi data user dan laporan audit; jangan di-deploy).
- `.aistudio/`, `bun.lock`, `tsconfig.tsbuildinfo`.
- `public/assets/aistudio/` dihapus seluruhnya dari wayu136 (tidak dipakai kode; isinya salinan rules lama dan screenshot, folder `public` bisa diakses publik).
- `.env.example` lama wayu136 berisi nilai rahasia sungguhan. Diganti versi kosong. **Anggap semua nilai itu bocor dan rotasi.**

## Langkah wajib setelah deploy
Lihat `SECURITY.md` bagian 2 (publish `firestore.rules`, jalankan `supabase-storage-security.sql`, isi `SUPABASE_SERVICE_ROLE_KEY` dan `MEDIA_SIGNING_SECRET`, hapus `NEXT_PUBLIC_SUPABASE_KEY`, App Check, Turnstile, Upstash).
Karena rules sekarang wajib `email_verified`, akun lama yang belum verifikasi akan melihat layar verifikasi email.