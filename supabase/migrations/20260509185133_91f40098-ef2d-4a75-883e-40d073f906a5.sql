
CREATE OR REPLACE FUNCTION public.submit_public_form(
  _form_id uuid,
  _answers jsonb,
  _name text DEFAULT NULL,
  _email text DEFAULT NULL,
  _phone text DEFAULT NULL,
  _user_agent text DEFAULT NULL,
  _client_ip text DEFAULT NULL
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
  SELECT * INTO v_form FROM forms WHERE id = _form_id AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'form_not_found_or_not_published'; END IF;

  -- 🔒 Rate limit por IP (10 / 10 min) quando disponível
  IF _client_ip IS NOT NULL AND length(_client_ip) > 0 THEN
    IF NOT public.check_rate_limit(
      'submit:' || _form_id::text || ':' || left(_client_ip, 64),
      10, 600
    ) THEN
      RAISE EXCEPTION 'rate_limit_exceeded';
    END IF;
  END IF;

  -- 🔒 Rate limit GLOBAL por formulário (120/min) — barreira contra flood
  IF NOT public.check_rate_limit(
    'submit:form:' || _form_id::text, 120, 60
  ) THEN
    RAISE EXCEPTION 'rate_limit_exceeded';
  END IF;

  IF _answers IS NULL OR jsonb_typeof(_answers) <> 'object' THEN
    RAISE EXCEPTION 'invalid_answers';
  END IF;
  v_payload_size := octet_length(_answers::text);
  IF v_payload_size > 100000 THEN RAISE EXCEPTION 'payload_too_large'; END IF;
  SELECT count(*) INTO v_count FROM jsonb_object_keys(_answers);
  IF v_count > 200 THEN RAISE EXCEPTION 'too_many_answers'; END IF;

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
