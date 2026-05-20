## Diagnóstico em forms.semarketize.com

Testei todas as rotas e o resultado é claro:

```
/              -> 200  (Landing OK)
/auth          -> 404 NOT_FOUND (Vercel)
/dashboard     -> 404
/forms         -> 404
/leads         -> 404
/admin         -> 404
/reset-password-> 404
/f/<slug>      -> 404   ← formulários públicos QUEBRADOS
```

**Hoje só a home funciona.** Qualquer link direto, refresh de página interna, ou URL pública de formulário (`/f/...`) devolve a tela de erro `404: NOT_FOUND` da Vercel — não chega no React Router.

### Causa raiz

O `vercel.json` está assim:

```json
"rewrites": [
  { "source": "/((?!assets/|.*\\..*).*)", "destination": "/index.html" }
],
"cleanUrls": true,
"trailingSlash": false
```

Dois problemas se somam:

1. `cleanUrls: true` faz a Vercel procurar `auth.html`, `dashboard.html` etc. antes de aplicar `rewrites`. Como esses arquivos não existem no `dist`, ela responde 404 sem nunca chegar no fallback para `index.html`.
2. O lookahead negativo `(?!assets/|.*\..*)` é frágil e em alguns matchers da Vercel não bate como esperado, agravando o problema.

O padrão recomendado para SPA Vite + React Router na Vercel é um rewrite simples e sem `cleanUrls`.

### Outros pontos verificados (sem erro)

- `/` carrega, bundle JS baixa, Supabase responde (refresh token 200).
- CSP em `vercel.json` permite `*.supabase.co` para fetch/WS — ok.
- `vite.config.ts` tem fallback de `VITE_SUPABASE_URL` / chave anon — explica por que a home não fica branca mesmo sem env na Vercel.
- Edge functions (`app-context`, `admin-users`, `dispatch-webhook`) são chamadas direto em `*.supabase.co`, então não dependem da Vercel.

### Pontos a confirmar com você (não vou mexer sem ok)

- **Recuperação de senha**: `ResetPassword.tsx` usa `window.location.origin + "/reset-password"`. Em produção isso vira `https://forms.semarketize.com/reset-password`. Para o link do email funcionar, esse URL precisa estar na lista de Redirect URLs do backend de autenticação. Hoje provavelmente só existe o domínio `*.lovable.app`. Posso adicionar.
- **Site URL do auth**: idem — convém apontar para `https://forms.semarketize.com` para que confirmações de email caiam no domínio certo.

---

## Plano de correção

### 1. Corrigir SPA routing no `vercel.json` (causa do 404)

Substituir o bloco de rewrites/cleanUrls por:

```json
"rewrites": [
  { "source": "/(.*)", "destination": "/index.html" }
]
```

E remover `"cleanUrls": true` e `"trailingSlash": false` (defaults da Vercel já servem). Manter todos os headers de segurança (HSTS, CSP, X-Frame-Options, etc.) exatamente como estão.

Resultado esperado: `/auth`, `/dashboard`, `/f/<slug>` e refresh em qualquer rota passam a servir `index.html` e o React Router assume.

### 2. Atualizar URLs de redirect do backend de auth

Via `configure_auth`, adicionar ao allow-list:

- `https://forms.semarketize.com`
- `https://forms.semarketize.com/**`
- `https://forms.semarketize.com/reset-password`
- `https://forms.semarketize.com/dashboard`

E (se você confirmar) definir `site_url = https://forms.semarketize.com` para que emails de confirmação e magic links apontem para o domínio de produção em vez do preview.

### 3. Validação após o deploy

Depois que você fizer o redeploy na Vercel, eu rodo no navegador:

- `GET` em cada rota (`/auth`, `/dashboard`, `/forms`, `/leads`, `/admin`, `/f/<slug-publicado>`) → todas devem responder 200 + UI correta.
- Login real → dashboard.
- Abrir um formulário público em `/f/<slug>` e submeter uma resposta de teste.
- Recuperação de senha → conferir se o link do email cai em `forms.semarketize.com/reset-password` e atualiza a senha.

---

## Detalhes técnicos

**Arquivo único a alterar no código**: `vercel.json` (rewrites + remover `cleanUrls`/`trailingSlash`, mantendo `headers`).

**Backend**: chamada `configure_auth` apenas com `additional_redirect_urls` (+ opcionalmente `site_url`). Sem migração de banco, sem mudança em edge functions.

**Risco**: baixo. A mudança no rewrite é o padrão oficial para SPA. Nada no app depende de `cleanUrls`. Os headers de segurança permanecem.

**Fora de escopo agora**: os achados de segurança (RLS, anon upload etc.) já foram tratados no turno anterior — esta tarefa é só destravar o domínio.
