-- Remove permissive public-read policies that leaked data across owners
DROP POLICY IF EXISTS "Anyone can view published forms" ON public.forms;
DROP POLICY IF EXISTS "Public can view fields of published forms" ON public.form_fields;

-- Security-definer function: returns a single published form by slug (for /f/:slug)
CREATE OR REPLACE FUNCTION public.get_public_form(_slug text)
RETURNS TABLE (
  id uuid,
  title text,
  description text,
  slug text,
  theme jsonb,
  settings jsonb,
  status form_status
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT f.id, f.title, f.description, f.slug, f.theme, f.settings, f.status
  FROM public.forms f
  WHERE f.slug = _slug AND f.status = 'published'
  LIMIT 1;
$$;

-- Security-definer function: returns fields of a published form
CREATE OR REPLACE FUNCTION public.get_public_form_fields(_form_id uuid)
RETURNS SETOF public.form_fields
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ff.*
  FROM public.form_fields ff
  JOIN public.forms f ON f.id = ff.form_id
  WHERE ff.form_id = _form_id AND f.status = 'published'
  ORDER BY ff.position;
$$;

REVOKE ALL ON FUNCTION public.get_public_form(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_form(text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_public_form_fields(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_form_fields(uuid) TO anon, authenticated;
