
CREATE POLICY "Form owners can delete uploads for their forms"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'form-uploads'
  AND EXISTS (
    SELECT 1 FROM public.forms f
    WHERE f.owner_id = auth.uid()
      AND (storage.foldername(name))[1] = f.id::text
  )
);

CREATE POLICY "Form owners can update uploads for their forms"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'form-uploads'
  AND EXISTS (
    SELECT 1 FROM public.forms f
    WHERE f.owner_id = auth.uid()
      AND (storage.foldername(name))[1] = f.id::text
  )
)
WITH CHECK (
  bucket_id = 'form-uploads'
  AND EXISTS (
    SELECT 1 FROM public.forms f
    WHERE f.owner_id = auth.uid()
      AND (storage.foldername(name))[1] = f.id::text
  )
);
