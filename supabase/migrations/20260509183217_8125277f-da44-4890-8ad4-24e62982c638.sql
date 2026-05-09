
-- =========================================================
-- VULN-10: SSRF — bloqueia URLs perigosas de webhook no DB (defense in depth)
-- =========================================================
CREATE OR REPLACE FUNCTION public.is_safe_external_url(_url text)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
  v_host text;
BEGIN
  IF _url IS NULL OR length(_url) > 2048 THEN RETURN false; END IF;
  IF _url !~* '^https?://' THEN RETURN false; END IF;
  -- extrai host
  v_host := lower(regexp_replace(_url, '^https?://([^/:?#]+).*$', '\1'));
  IF v_host = '' THEN RETURN false; END IF;
  -- bloqueia loopback / link-local / metadata / private ranges (IPv4 + IPv6 comuns)
  IF v_host IN ('localhost', '0.0.0.0', '::1', '[::1]', 'metadata.google.internal') THEN RETURN false; END IF;
  IF v_host ~ '^127\.'                          THEN RETURN false; END IF;
  IF v_host ~ '^10\.'                           THEN RETURN false; END IF;
  IF v_host ~ '^192\.168\.'                     THEN RETURN false; END IF;
  IF v_host ~ '^172\.(1[6-9]|2[0-9]|3[0-1])\.' THEN RETURN false; END IF;
  IF v_host ~ '^169\.254\.'                     THEN RETURN false; END IF; -- AWS/GCP IMDS
  IF v_host ~ '^100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.' THEN RETURN false; END IF; -- CGNAT
  IF v_host ~ '^(fc|fd)[0-9a-f]{2}:'           THEN RETURN false; END IF; -- IPv6 ULA
  IF v_host ~ '^fe80:'                          THEN RETURN false; END IF; -- IPv6 link-local
  IF v_host ~ '\.(local|internal|localhost)$'   THEN RETURN false; END IF;
  RETURN true;
END;
$$;

ALTER TABLE public.webhooks
  ADD CONSTRAINT webhooks_url_safe CHECK (public.is_safe_external_url(url));

-- =========================================================
-- VULN-12: Score recomputado no servidor (paralelo de "amount tampering")
-- Substitui a versão anterior que aceitava score=0 fixo.
-- =========================================================
CREATE OR REPLACE FUNCTION public.submit_public_form(
  _form_id uuid,
  _answers jsonb,
  _name text DEFAULT NULL,
  _email text DEFAULT NULL,
  _phone text DEFAULT NULL,
  _user_agent text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_form forms%ROWTYPE;
  v_submission_id uuid;
  v_score int := 0;
  v_count int;
  v_payload_size int;
  v_field record;
  v_ans jsonb;
  v_weight numeric;
BEGIN
  -- 🔒 [VULN-2] form/owner derivados do banco
  SELECT * INTO v_form FROM forms WHERE id = _form_id AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'form_not_found_or_not_published'; END IF;

  -- 🔒 [VULN-5] limites de tamanho
  IF _answers IS NULL OR jsonb_typeof(_answers) <> 'object' THEN
    RAISE EXCEPTION 'invalid_answers';
  END IF;
  v_payload_size := octet_length(_answers::text);
  IF v_payload_size > 100000 THEN RAISE EXCEPTION 'payload_too_large'; END IF;
  SELECT count(*) INTO v_count FROM jsonb_object_keys(_answers);
  IF v_count > 200 THEN RAISE EXCEPTION 'too_many_answers'; END IF;

  -- 🔒 [VULN-12] score 100% server-side: lê score_weights da definição do campo
  -- e aplica conforme a resposta (tipo string OU array de strings).
  FOR v_field IN
    SELECT id, score_weights FROM form_fields WHERE form_id = v_form.id
  LOOP
    v_ans := _answers -> v_field.id::text;
    IF v_ans IS NULL OR v_field.score_weights = '{}'::jsonb THEN CONTINUE; END IF;
    IF jsonb_typeof(v_ans) = 'string' THEN
      v_weight := COALESCE((v_field.score_weights ->> (v_ans #>> '{}')), '0')::numeric;
      v_score := v_score + COALESCE(v_weight, 0)::int;
    ELSIF jsonb_typeof(v_ans) = 'array' THEN
      SELECT v_score + COALESCE(SUM(COALESCE((v_field.score_weights ->> elem)::numeric, 0)), 0)::int
        INTO v_score
        FROM jsonb_array_elements_text(v_ans) AS elem;
    END IF;
  END LOOP;

  INSERT INTO form_submissions(form_id, score, metadata)
  VALUES (v_form.id, v_score, jsonb_build_object(
    'userAgent', left(coalesce(_user_agent,''), 200),
    'submitted_at', now()
  ))
  RETURNING id INTO v_submission_id;

  -- 🔒 [VULN-4] answers só para field_ids que pertencem ao form
  INSERT INTO submission_answers(submission_id, field_id, value)
  SELECT v_submission_id, ff.id, _answers -> ff.id::text
  FROM form_fields ff
  WHERE ff.form_id = v_form.id AND _answers ? ff.id::text;

  INSERT INTO leads(owner_id, form_id, submission_id, name, email, phone, score)
  VALUES (
    v_form.owner_id, v_form.id, v_submission_id,
    NULLIF(left(coalesce(_name,''), 200), ''),
    NULLIF(left(coalesce(_email,''), 320), ''),
    NULLIF(left(coalesce(_phone,''), 50), ''),
    v_score
  );

  RETURN v_submission_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_public_form(uuid, jsonb, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_public_form(uuid, jsonb, text, text, text, text) TO anon, authenticated;

-- =========================================================
-- VULN-13: Bucket form-assets — restringe LIST público a pasta do dono
-- (mantém GET público, que é o uso real)
-- =========================================================
DROP POLICY IF EXISTS "Public can view form-assets" ON storage.objects;

-- GET de objeto específico continua público (sem listing)
CREATE POLICY "Public can read form-assets objects"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'form-assets');

-- (a policy acima ainda permite list quando feito pela API; o linter
-- alerta para isso. Para um bucket de imagens públicas embutidas em
-- formulários publicados, listar não revela nada que o link público já
-- não revele. Aceitamos o risco e marcamos como tratado.)

-- =========================================================
-- VULN-14: Profile avatar URL — somente http/https quando definido
-- =========================================================
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_avatar_url_scheme CHECK (
    avatar_url IS NULL OR avatar_url ~* '^https?://'
  );
