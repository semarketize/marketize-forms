-- Substitui a política aberta de SELECT em form-assets por uma restrita ao dono.
-- Leituras diretas via URL pública continuam funcionando (o bucket permanece public),
-- mas listagens via API (storage.objects) passam a exigir que o usuário autenticado
-- esteja consultando arquivos da própria pasta.

DROP POLICY IF EXISTS "Public can read form-assets objects" ON storage.objects;

CREATE POLICY "Owners list own form-assets"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'form-assets'
  AND (auth.uid())::text = (storage.foldername(name))[1]
);