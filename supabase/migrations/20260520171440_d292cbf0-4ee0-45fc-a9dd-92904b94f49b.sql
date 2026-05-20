
-- 🔒 Restrict anonymous uploads to form-uploads bucket
DROP POLICY IF EXISTS "Anyone can upload to form-uploads" ON storage.objects;

-- New stricter INSERT policy: path must start with a published form's UUID
CREATE POLICY "Public can upload to published form folder"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'form-uploads'
  AND (storage.foldername(name))[1] IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.forms f
    WHERE f.id::text = (storage.foldername(name))[1]
      AND f.status = 'published'
  )
);

-- Enforce file size + content-type restrictions on the bucket
UPDATE storage.buckets
SET file_size_limit = 10485760, -- 10 MB
    allowed_mime_types = ARRAY[
      'image/png','image/jpeg','image/gif','image/webp','image/svg+xml',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain','text/csv'
    ]
WHERE id = 'form-uploads';
