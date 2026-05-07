## Objetivo

Tornar o Marketize Forms um sistema **privado e por convite**: remover cadastro público, esconder a aba "Criar conta", e criar um **Painel Super Admin** onde apenas você (`semarketize@gmail.com`) pode criar, listar e remover usuários.

---

## 1. Definir o Super Admin

- Adicionar valor `'super_admin'` ao enum `app_role` (já existem `admin` e `member`).
- Inserir o registro em `user_roles` para o usuário `semarketize@gmail.com` (busca via `auth.users.email`).
- Atualizar o trigger `handle_new_user` para continuar criando perfis, mas **sem** atribuir `super_admin` automaticamente.

## 2. Bloquear cadastros públicos

- Chamar `configure_auth` com `disable_signup: true` — qualquer tentativa via `supabase.auth.signUp` passará a falhar no servidor.
- Na tela `/auth`, remover a aba "Criar conta" e o formulário de signup. Manter apenas:
  - Login por e-mail/senha
  - Login com Google (opcional — se quiser também restringir, removo)
  - Link "Esqueci minha senha"
- Remover botões "Criar conta" da Landing e qualquer CTA de signup.
- Após login, validar se o usuário existe na base; caso contrário (Google login de e-mail não autorizado), fazer signOut e mostrar mensagem.

## 3. Painel Super Admin (`/admin`)

Nova rota protegida que só carrega se o usuário tiver role `super_admin`. Caso contrário, redireciona para `/dashboard`.

**Funcionalidades:**

- **Listar usuários**: nome, e-mail, papel (admin/member), data de criação, último acesso, total de formulários e leads.
- **Criar usuário**: formulário com nome, e-mail, senha temporária e papel inicial. O usuário criado já vem confirmado (não precisa verificar e-mail).
- **Editar papel**: promover/rebaixar entre `admin` e `member` (não permite alterar outro super admin).
- **Resetar senha**: gera nova senha temporária.
- **Desativar/Excluir usuário**: remove acesso e dados associados (cascade já existe via FKs).

**Componente de navegação:** adicionar item "Admin" no `AppLayout` que só aparece para super admins.

## 4. Edge Function `admin-users`

Como criar/excluir usuários requer a `service_role key` (não pode ser feito do front), criar uma edge function com endpoints:

- `POST /admin-users` — cria usuário (`auth.admin.createUser` + insere em `user_roles`).
- `GET /admin-users` — lista usuários enriquecidos com dados de `auth.users` + `profiles` + contagens.
- `PATCH /admin-users/:id` — altera papel ou reseta senha.
- `DELETE /admin-users/:id` — remove usuário.

A função valida o JWT do chamador e checa via RPC `has_role(uid, 'super_admin')` antes de qualquer operação. Sem `verify_jwt = false` (precisa do JWT do super admin).

## 5. RLS e segurança

- Política adicional em `user_roles`: super admin pode ver/gerenciar todos os papéis (via `has_role`).
- Manter o restante das políticas inalterado — cada usuário continua isolado nos seus formulários/leads.

---

## Detalhes técnicos

```text
Migrações:
  - ALTER TYPE app_role ADD VALUE 'super_admin'
  - INSERT INTO user_roles (super_admin para semarketize@gmail.com)
  - Novas policies em user_roles para super admin

Edge function:
  supabase/functions/admin-users/index.ts
  (verify_jwt = true, usa SUPABASE_SERVICE_ROLE_KEY)

Frontend:
  - src/pages/Admin.tsx               (listagem + ações)
  - src/components/AdminRoute.tsx     (guard de rota)
  - src/hooks/useRole.tsx             (hook que retorna papel atual)
  - src/pages/Auth.tsx                (remove aba signup)
  - src/pages/Landing.tsx             (remove CTAs de signup)
  - src/components/AppLayout.tsx      (item "Admin" condicional)
  - src/App.tsx                       (rota /admin)

Auth config:
  - disable_signup = true
  - auto_confirm_email = true (apenas para usuários criados pelo admin via service role)
```

---

## Perguntas antes de implementar

1. **Login com Google**: quer manter habilitado (e bloquear se o e-mail não estiver na sua base) ou desabilitar completamente, deixando só e-mail/senha? Desabilitar deixando apenas com email e senha.
2. **Senha do super admin** `semarketize@gmail.com`: esse usuário já existe na base? Se não, devo criar agora com uma senha temporária que você definir, ou você prefere criar manualmente e eu só atribuo o papel? Basta você atribuir o papel, esse usuário já existe 
  &nbsp;