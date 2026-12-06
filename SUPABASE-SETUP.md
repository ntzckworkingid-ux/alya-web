# Setup Supabase Storage Aman — Alya Community

Semua upload media (foto, GIF, video) sekarang **diproses lewat server Next.js** (`/api/media/upload`) menggunakan **`SUPABASE_SERVICE_ROLE_KEY`** dan disajikan lewat URL bertanda tangan waktu terbatas (`/api/media/file?...`).

Browser **tidak lagi menyimpan atau menggunakan** `NEXT_PUBLIC_SUPABASE_KEY` untuk mengunggah langsung ke Supabase, sehingga celah upload anonim (M-02) dan kebocoran media publik (M-01) tertutup total.

## Langkah Setup & Migrasi

1. **Jalankan SQL Hardening di Supabase Dashboard**
   - Buka **Supabase Dashboard → SQL Editor**.
   - Salin dan jalankan seluruh isi file **`supabase-storage-security.sql`**.
   - Script ini akan:
     - Mengubah bucket `media` menjadi **`public = false`** (privat).
     - Menghapus semua policy `anon` / `public` pada `storage.objects`.
     - Membuat bucket opsional `avatars` (hanya baca publik, tanpa izin upload anonim).
     - Menghapus file PoC (`poc/probe.png`, `poc/big.png`) jika masih ada.

2. **Atur Environment Variables di Vercel / `.env.local`**
   - `SUPABASE_URL` = URL project Supabase kamu (`https://<ref>.supabase.co`).
   - `SUPABASE_SERVICE_ROLE_KEY` = **Service Role / Secret key** dari Supabase Dashboard → Project Settings → API (**JANGAN** beri awalan `NEXT_PUBLIC_`).
   - `SUPABASE_BUCKET` = `media`
   - `MEDIA_SIGNING_SECRET` = string acak minimal 32 karakter (contoh: `openssl rand -hex 32`) untuk menandatangani URL `/api/media/file`.
   - *(Opsional)* `SUPABASE_AVATAR_BUCKET` = `avatars` jika ingin foto profil memakai bucket publik read-only terpisah.
   - **Hapus** `NEXT_PUBLIC_SUPABASE_KEY` dari Vercel Environment Variables dan lakukan **Rotate Key** pada Publishable/Anon key lama di Supabase Dashboard jika pernah tersebar.

3. **Redeploy Aplikasi**
   - Setelah env diperbarui, redeploy di Vercel agar `/api/media/upload` dan `/api/media/file` aktif.