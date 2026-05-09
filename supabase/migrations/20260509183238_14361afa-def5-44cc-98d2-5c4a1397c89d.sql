
CREATE OR REPLACE FUNCTION public.is_safe_external_url(_url text)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
SET search_path = public
AS $$
DECLARE v_host text;
BEGIN
  IF _url IS NULL OR length(_url) > 2048 THEN RETURN false; END IF;
  IF _url !~* '^https?://' THEN RETURN false; END IF;
  v_host := lower(regexp_replace(_url, '^https?://([^/:?#]+).*$', '\1'));
  IF v_host = '' THEN RETURN false; END IF;
  IF v_host IN ('localhost','0.0.0.0','::1','[::1]','metadata.google.internal') THEN RETURN false; END IF;
  IF v_host ~ '^127\.' THEN RETURN false; END IF;
  IF v_host ~ '^10\.' THEN RETURN false; END IF;
  IF v_host ~ '^192\.168\.' THEN RETURN false; END IF;
  IF v_host ~ '^172\.(1[6-9]|2[0-9]|3[0-1])\.' THEN RETURN false; END IF;
  IF v_host ~ '^169\.254\.' THEN RETURN false; END IF;
  IF v_host ~ '^100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.' THEN RETURN false; END IF;
  IF v_host ~ '^(fc|fd)[0-9a-f]{2}:' THEN RETURN false; END IF;
  IF v_host ~ '^fe80:' THEN RETURN false; END IF;
  IF v_host ~ '\.(local|internal|localhost)$' THEN RETURN false; END IF;
  RETURN true;
END;
$$;
