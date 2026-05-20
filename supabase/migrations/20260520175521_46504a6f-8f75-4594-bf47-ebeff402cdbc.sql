
DROP FUNCTION IF EXISTS public.get_public_form_fields(uuid);

CREATE OR REPLACE FUNCTION public.get_public_form_fields(_form_id uuid)
RETURNS TABLE (
  id uuid,
  form_id uuid,
  "position" int,
  type field_type,
  label text,
  description text,
  placeholder text,
  required boolean,
  options jsonb,
  logic jsonb,
  validation jsonb,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ff.id, ff.form_id, ff."position", ff.type, ff.label, ff.description,
         ff.placeholder, ff.required, ff.options, ff.logic, ff.validation, ff.created_at
  FROM public.form_fields ff
  JOIN public.forms f ON f.id = ff.form_id
  WHERE ff.form_id = _form_id AND f.status = 'published'
  ORDER BY ff."position";
$$;

DROP POLICY IF EXISTS "Public can upload to published form folder" ON storage.objects;

CREATE POLICY "Public can upload to published form folder"
ON storage.objects
FOR INSERT
TO public
WITH CHECK (
  bucket_id = 'form-uploads'
  AND (storage.foldername(name))[1] IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.forms f
    JOIN public.form_fields ff ON ff.form_id = f.id
    WHERE f.id::text = (storage.foldername(name))[1]
      AND f.status = 'published'
      AND ff.type = 'file_upload'
  )
);
