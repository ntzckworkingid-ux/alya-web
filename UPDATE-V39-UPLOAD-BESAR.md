# Update V39: Upload file besar (fix HTTP 413)

Penyebab: fungsi serverless Vercel menolak body request > ~4,5 MB (413) sebelum kode jalan.

- File > 3,5 MB kini diunggah langsung ke Supabase lewat signed upload URL (`/api/media/direct`), tidak lewat Vercel.
- Server memvalidasi ulang setelah upload (magic bytes + ukuran); file tidak valid dihapus.
- File <= 3,5 MB tetap lewat `/api/media/upload` seperti sebelumnya.
- Header apikey diambil dari `NEXT_PUBLIC_SUPABASE_KEY` (key publishable/anon, bersifat publik) jika Supabase minta header apikey saat PUT.
- Pastikan bucket `media` punya file_size_limit 40 MB (lihat supabase-storage-security.sql).

Berkas: `app/api/media/direct/route.js` (baru), `lib/chat.js`, `public/sw.js` (cache v30).
