-- 1) Revogar EXECUTE padrão de TODAS as funções sensíveis (anon + authenticated + public)
REVOKE EXECUTE ON FUNCTION public.handle_new_user()                       FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.tg_set_updated_at()                      FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.tg_increment_submissions()               FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role)          FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_super_admin(uuid)                     FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_safe_external_url(text)               FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_public_form(text)                    FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_public_form_fields(uuid)             FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_public_form(uuid, jsonb, text, text, text, text, text) FROM PUBLIC, anon, authenticated;

-- 2) Re-conceder EXECUTE apenas para o que cada papel realmente precisa

-- Endpoints públicos do formulário (necessários para anon e usuários logados)
GRANT EXECUTE ON FUNCTION public.get_public_form(text)            TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_form_fields(uuid)     TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_public_form(uuid, jsonb, text, text, text, text, text) TO anon, authenticated;

-- Helpers de autorização: chamadas diretas só por usuários autenticados
-- (continuam acessíveis dentro de políticas RLS, que rodam como dono da função)
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role)  TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin(uuid)             TO authenticated;

-- handle_new_user / tg_set_updated_at / tg_increment_submissions / check_rate_limit /
-- is_safe_external_url: NÃO recebem GRANT — só são invocadas por triggers ou
-- por outras funções SECURITY DEFINER (que rodam com privilégios do owner).