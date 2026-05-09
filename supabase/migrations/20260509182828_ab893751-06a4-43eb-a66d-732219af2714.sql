
-- =========================================================
-- VULN-1, VULN-2, VULN-4, VULN-5: hardening de submissão pública
-- =========================================================

-- 1) Remove policies fracas
DROP POLICY IF EXISTS "Public can insert leads via published forms" ON public.leads;
DROP POLICY IF EXISTS "Anyone can submit to published forms" ON public.form_submissions;
DROP POLICY IF EXISTS "Public insert answers for published forms" ON public.submission_answers;

-- 2) RPC atômica para submissão pública (SECURITY DEFINER).
-- Valida formulário publicado, deriva owner_id do form (não do cliente),
-- limita tamanho de answers e quantidade de campos, vincula somente field_ids
-- pertencentes ao formulário.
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
BEGIN
  -- 🔒 SEGURANÇA [VULN-2]: deriva form/owner do banco, nunca do cliente
  SELECT * INTO v_form FROM forms WHERE id = _form_id AND status = 'published';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'form_not_found_or_not_published';
  END IF;

  -- 🔒 SEGURANÇA [VULN-5/A3]: limites de tamanho (DoS prevention)
  IF _answers IS NULL OR jsonb_typeof(_answers) <> 'object' THEN
    RAISE EXCEPTION 'invalid_answers';
  END IF;
  v_payload_size := octet_length(_answers::text);
  IF v_payload_size > 100000 THEN
    RAISE EXCEPTION 'payload_too_large';
  END IF;
  SELECT count(*) INTO v_count FROM jsonb_object_keys(_answers);
  IF v_count > 200 THEN
    RAISE EXCEPTION 'too_many_answers';
  END IF;

  -- Cria submission
  INSERT INTO form_submissions(form_id, score, metadata)
  VALUES (
    v_form.id,
    0,
    jsonb_build_object(
      'userAgent', left(coalesce(_user_agent, ''), 200),
      'submitted_at', now()
    )
  )
  RETURNING id INTO v_submission_id;

  -- 🔒 SEGURANÇA [VULN-4]: insere answers SOMENTE para field_ids reais do form
  INSERT INTO submission_answers(submission_id, field_id, value)
  SELECT v_submission_id, ff.id, _answers -> ff.id::text
  FROM form_fields ff
  WHERE ff.form_id = v_form.id
    AND _answers ? ff.id::text;

  -- Cria lead com owner_id derivado do form (não do cliente)
  INSERT INTO leads(owner_id, form_id, submission_id, name, email, phone, score)
  VALUES (
    v_form.owner_id,
    v_form.id,
    v_submission_id,
    NULLIF(left(coalesce(_name,''), 200), ''),
    NULLIF(left(coalesce(_email,''), 320), ''),
    NULLIF(left(coalesce(_phone,''), 50), ''),
    0
  );

  RETURN v_submission_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_public_form(uuid, jsonb, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_public_form(uuid, jsonb, text, text, text, text) TO anon, authenticated;

-- 3) RPC para invocar dispatch-webhook a partir do banco com segredo interno.
-- Dispatch-webhook agora exigirá esse segredo e re-buscará dados do DB.
-- (a chamada continua sendo feita do cliente, mas sem confiar em payload do cliente).
-- Aqui apenas garantimos que apenas o submission_id é necessário.

-- =========================================================
-- VULN-7: admin-users — fortalece check de super_admin no SQL
-- =========================================================
-- (correção principal está no edge function; aqui adicionamos função utilitária)
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id = _user_id AND role = 'super_admin')
$$;

-- =========================================================
-- VULN-5: tamanhos máximos no schema (defense in depth)
-- =========================================================
ALTER TABLE public.leads
  ADD CONSTRAINT leads_email_len CHECK (email IS NULL OR char_length(email) <= 320),
  ADD CONSTRAINT leads_name_len  CHECK (name  IS NULL OR char_length(name)  <= 200),
  ADD CONSTRAINT leads_phone_len CHECK (phone IS NULL OR char_length(phone) <= 50),
  ADD CONSTRAINT leads_notes_len CHECK (notes IS NULL OR char_length(notes) <= 5000);
