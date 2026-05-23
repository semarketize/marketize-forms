-- rate_limits é tabela interna; clientes não devem acessá-la.
-- Políticas explícitas que negam tudo para anon/authenticated.
-- A função SECURITY DEFINER check_rate_limit continua funcionando porque
-- roda com privilégios do owner (bypass de RLS via permissões de tabela).

CREATE POLICY "Deny all access to rate_limits"
ON public.rate_limits
AS RESTRICTIVE
FOR ALL
TO anon, authenticated
USING (false)
WITH CHECK (false);