DROP POLICY IF EXISTS "Public can upload to published form folder" ON storage.objects;
CREATE POLICY "Public can upload to published form folder"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'form-uploads'
  AND (storage.foldername(name))[1] IS NOT NULL
  AND COALESCE((metadata->>'mimetype'), '') IN ('image/png','image/jpeg','image/gif','image/webp','application/pdf')
  AND COALESCE((metadata->>'size')::bigint, 0) <= 10485760
  AND EXISTS (
    SELECT 1
    FROM forms f
    JOIN form_fields ff ON ff.form_id = f.id
    WHERE (f.id)::text = (storage.foldername(objects.name))[1]
      AND f.status = 'published'
      AND ff.type = 'file_upload'
  )
);

DROP POLICY IF EXISTS "Users can upload own form-assets" ON storage.objects;
CREATE POLICY "Users can upload own form-assets"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'form-assets'
  AND (auth.uid())::text = (storage.foldername(name))[1]
  AND COALESCE((metadata->>'mimetype'), '') IN ('image/png','image/jpeg','image/gif','image/webp')
  AND COALESCE((metadata->>'size')::bigint, 0) <= 5242880
);