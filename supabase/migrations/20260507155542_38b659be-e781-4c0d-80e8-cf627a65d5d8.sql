-- Public bucket for form theme assets (backgrounds, logos, per-field images)
INSERT INTO storage.buckets (id, name, public)
VALUES ('form-assets', 'form-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Anyone can view (public bucket)
CREATE POLICY "Public can view form-assets"
ON storage.objects FOR SELECT
USING (bucket_id = 'form-assets');

-- Owners (folder = user_id) can upload/update/delete
CREATE POLICY "Users can upload own form-assets"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'form-assets'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can update own form-assets"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'form-assets'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete own form-assets"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'form-assets'
  AND auth.uid()::text = (storage.foldername(name))[1]
);
