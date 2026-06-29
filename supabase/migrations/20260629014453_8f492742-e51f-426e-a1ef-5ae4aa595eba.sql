DROP POLICY IF EXISTS "Owners view form uploads" ON storage.objects;
CREATE POLICY "Form owners can view uploads for their forms"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'form-uploads'
  AND EXISTS (
    SELECT 1 FROM public.forms f
    WHERE f.owner_id = auth.uid()
      AND (storage.foldername(objects.name))[1] = f.id::text
  )
);