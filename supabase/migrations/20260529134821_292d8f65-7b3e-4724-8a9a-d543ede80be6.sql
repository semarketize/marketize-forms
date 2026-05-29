-- Fase 3 — Analytics
-- 1) form_views: rastreia visualizações, UTM, progresso e conclusão por sessão
CREATE TABLE public.form_views (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  form_id uuid NOT NULL,
  session_id uuid NOT NULL,
  utm jsonb NOT NULL DEFAULT '{}'::jsonb,
  referrer text,
  user_agent text,
  last_field_idx integer NOT NULL DEFAULT 0,
  completed boolean NOT NULL DEFAULT false,
  submission_id uuid,
  started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE UNIQUE INDEX form_views_form_session_uniq ON public.form_views(form_id, session_id);
CREATE INDEX form_views_form_id_idx ON public.form_views(form_id);
CREATE INDEX form_views_started_at_idx ON public.form_views(started_at DESC);

GRANT SELECT ON public.form_views TO authenticated;
GRANT ALL ON public.form_views TO service_role;

ALTER TABLE public.form_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners view form_views"
  ON public.form_views FOR SELECT
  USING (EXISTS (SELECT 1 FROM forms f WHERE f.id = form_views.form_id AND f.owner_id = auth.uid()));

-- 2) Adiciona started_at em form_submissions (para tempo de preenchimento)
ALTER TABLE public.form_submissions ADD COLUMN IF NOT EXISTS started_at timestamptz;

-- 3) RPC pública: registra view inicial (idempotente por session_id)
CREATE OR REPLACE FUNCTION public.track_form_view(
  _slug text,
  _session_id uuid,
  _utm jsonb DEFAULT '{}'::jsonb,
  _referrer text DEFAULT NULL,
  _user_agent text DEFAULT NULL,
  _client_ip text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_form_id uuid;
BEGIN
  SELECT id INTO v_form_id FROM forms WHERE slug = _slug AND status = 'published';
  IF v_form_id IS NULL THEN RETURN; END IF;

  -- Rate limit por IP+formulário (60 views / 10 min)
  IF _client_ip IS NOT NULL AND length(_client_ip) > 0 THEN
    IF NOT public.check_rate_limit('view:' || v_form_id::text || ':' || left(_client_ip, 64), 60, 600) THEN
      RETURN;
    END IF;
  END IF;

  INSERT INTO form_views(form_id, session_id, utm, referrer, user_agent)
  VALUES (
    v_form_id, _session_id,
    COALESCE(_utm, '{}'::jsonb),
    NULLIF(left(coalesce(_referrer,''), 500), ''),
    NULLIF(left(coalesce(_user_agent,''), 300), '')
  )
  ON CONFLICT (form_id, session_id) DO NOTHING;
END;
$$;

-- 4) RPC pública: atualiza progresso (último índice de campo visto)
CREATE OR REPLACE FUNCTION public.track_form_progress(
  _slug text,
  _session_id uuid,
  _field_idx integer
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_form_id uuid;
BEGIN
  SELECT id INTO v_form_id FROM forms WHERE slug = _slug AND status = 'published';
  IF v_form_id IS NULL THEN RETURN; END IF;

  UPDATE form_views
     SET last_field_idx = GREATEST(last_field_idx, COALESCE(_field_idx, 0)),
         updated_at = now()
   WHERE form_id = v_form_id AND session_id = _session_id;
END;
$$;

-- 5) Atualiza submit_public_form para aceitar session_id e UTM, marcando conclusão
CREATE OR REPLACE FUNCTION public.submit_public_form(
  _form_id uuid,
  _answers jsonb,
  _name text DEFAULT NULL,
  _email text DEFAULT NULL,
  _phone text DEFAULT NULL,
  _user_agent text DEFAULT NULL,
  _client_ip text DEFAULT NULL,
  _session_id uuid DEFAULT NULL,
  _utm jsonb DEFAULT '{}'::jsonb,
  _started_at timestamptz DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_form forms%ROWTYPE;
  v_submission_id uuid;
  v_score int := 0;
  v_count int;
  v_payload_size int;
  v_field record;
  v_ans jsonb;
  v_weight numeric;
  v_expires_at timestamptz;
  v_limit int;
BEGIN
  SELECT * INTO v_form FROM forms WHERE id = _form_id AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'form_not_found_or_not_published'; END IF;

  BEGIN v_expires_at := NULLIF(v_form.settings->>'expiresAt','')::timestamptz;
  EXCEPTION WHEN others THEN v_expires_at := NULL; END;
  IF v_expires_at IS NOT NULL AND v_expires_at < now() THEN RAISE EXCEPTION 'form_expired'; END IF;

  BEGIN v_limit := NULLIF(v_form.settings->>'responseLimit','')::int;
  EXCEPTION WHEN others THEN v_limit := NULL; END;
  IF v_limit IS NOT NULL AND v_limit > 0 AND v_form.submissions_count >= v_limit THEN
    RAISE EXCEPTION 'form_limit_reached';
  END IF;

  IF _client_ip IS NOT NULL AND length(_client_ip) > 0 THEN
    IF NOT public.check_rate_limit('submit:' || _form_id::text || ':' || left(_client_ip, 64), 10, 600) THEN
      RAISE EXCEPTION 'rate_limit_exceeded';
    END IF;
  END IF;
  IF NOT public.check_rate_limit('submit:form:' || _form_id::text, 120, 60) THEN
    RAISE EXCEPTION 'rate_limit_exceeded';
  END IF;

  IF _answers IS NULL OR jsonb_typeof(_answers) <> 'object' THEN RAISE EXCEPTION 'invalid_answers'; END IF;
  v_payload_size := octet_length(_answers::text);
  IF v_payload_size > 100000 THEN RAISE EXCEPTION 'payload_too_large'; END IF;
  SELECT count(*) INTO v_count FROM jsonb_object_keys(_answers);
  IF v_count > 200 THEN RAISE EXCEPTION 'too_many_answers'; END IF;

  FOR v_field IN SELECT id, score_weights FROM form_fields WHERE form_id = v_form.id LOOP
    v_ans := _answers -> v_field.id::text;
    IF v_ans IS NULL OR v_field.score_weights = '{}'::jsonb THEN CONTINUE; END IF;
    IF jsonb_typeof(v_ans) = 'string' THEN
      v_weight := COALESCE((v_field.score_weights ->> (v_ans #>> '{}')), '0')::numeric;
      v_score := v_score + COALESCE(v_weight, 0)::int;
    ELSIF jsonb_typeof(v_ans) = 'array' THEN
      SELECT v_score + COALESCE(SUM(COALESCE((v_field.score_weights ->> elem)::numeric, 0)), 0)::int
        INTO v_score FROM jsonb_array_elements_text(v_ans) AS elem;
    END IF;
  END LOOP;

  INSERT INTO form_submissions(form_id, score, started_at, metadata)
  VALUES (
    v_form.id, v_score,
    COALESCE(_started_at, now()),
    jsonb_build_object(
      'userAgent', left(coalesce(_user_agent,''), 200),
      'submitted_at', now(),
      'session_id', _session_id,
      'utm', COALESCE(_utm, '{}'::jsonb)
    )
  ) RETURNING id INTO v_submission_id;

  INSERT INTO submission_answers(submission_id, field_id, value)
  SELECT v_submission_id, ff.id, _answers -> ff.id::text
  FROM form_fields ff
  WHERE ff.form_id = v_form.id AND _answers ? ff.id::text;

  INSERT INTO leads(owner_id, form_id, submission_id, name, email, phone, score)
  VALUES (v_form.owner_id, v_form.id, v_submission_id,
    NULLIF(left(coalesce(_name,''), 200), ''),
    NULLIF(left(coalesce(_email,''), 320), ''),
    NULLIF(left(coalesce(_phone,''), 50), ''),
    v_score);

  -- Marca a view como concluída
  IF _session_id IS NOT NULL THEN
    UPDATE form_views
       SET completed = true,
           completed_at = now(),
           submission_id = v_submission_id,
           updated_at = now()
     WHERE form_id = v_form.id AND session_id = _session_id;
  END IF;

  RETURN v_submission_id;
END;
$$;