-- ============================================================================
-- ALYA COMMUNITY — SUPABASE STORAGE SECURITY HARDENING (FIX M-01 & M-02)
-- Jalankan di Supabase Dashboard -> SQL Editor (sebagai role postgres/admin).
-- ============================================================================

-- 1. Ubah bucket `media` menjadi PRIVAT (memblokir akses publik /object/public/media/*)
UPDATE storage.buckets
SET public = false,
    file_size_limit = 41943040, -- 40 MB max
    allowed_mime_types = ARRAY[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'video/mp4', 'video/webm', 'video/quicktime', 'video/3gpp'
    ]
WHERE id = 'media';

-- 2. Hapus SEMUA policy lama yang mengizinkan role `anon` atau `public` membaca / mengunggah langsung
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND (
        policyname ILIKE '%media%'
        OR policyname ILIKE '%anon%'
        OR policyname ILIKE '%public%'
        OR policyname ILIKE '%upload%'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects;', pol.policyname);
  END LOOP;
END $$;

-- 3. Pastikan RLS aktif di storage.objects.
--    Dengan tidak adanya policy untuk `anon` atau `authenticated` pada bucket `media`,
--    SEMUA upload dan download wajib melewati backend Next.js (/api/media/upload dan
--    /api/media/file) menggunakan SUPABASE_SERVICE_ROLE_KEY setelah memverifikasi
--    Firebase ID Token + email_verified + magic-byte file + HMAC URL bertanda tangan.
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- 4. (Opsional) Bucket terpisah khusus avatar publik (HANYA baca publik; upload TETAP wajib lewat server)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  4194304, -- 4 MB max
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 4194304,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

DROP POLICY IF EXISTS "avatars_public_read_only" ON storage.objects;
CREATE POLICY "avatars_public_read_only"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'avatars');
-- Sengaja TIDAK ada policy INSERT/UPDATE/DELETE untuk anon/authenticated pada `avatars`.

-- 5. Bersihkan file sisa PoC audit yang diunggah secara anonim sebelumnya (jika masih ada)
DELETE FROM storage.objects
WHERE bucket_id = 'media'
  AND (
    name LIKE 'poc/%'
    OR name IN ('poc/probe.png', 'poc/big.png')
  );
