## Objetivo

Garantir que nenhum arquivo `.env`, chave privada, certificado ou credencial seja enviado ao GitHub via sync automático do Lovable — nem agora, nem por engano no futuro.

## Estado atual

- O `.gitignore` já contém `.env`, `.env.*` e exceção para `.env.example` (adicionado na auditoria anterior).
- Existe um arquivo `.env` no projeto, mas ele é gerado automaticamente pelo Lovable Cloud e contém **apenas** valores públicos (`VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` — a publishable/anon key é segura para ficar no client por design da Supabase). Mesmo assim, vamos tratá-lo como sensível por princípio.
- Segredos reais (service role key, LOVABLE_API_KEY, etc.) **não vivem em arquivo** — ficam no cofre do Lovable Cloud e são injetados em runtime nas edge functions. Esses não correm risco.

## O que será feito

### 1. Expandir o `.gitignore` com todos os padrões comuns de segredo

Acrescentar à seção já existente:

```
# Env files — todos os formatos comuns
.env
.env.*
.env.local
.env.development
.env.production
.env.test
*.env
!.env.example
!.env.sample

# Chaves privadas e certificados
*.pem
*.key
*.p12
*.pfx
*.cer
*.crt
id_rsa
id_ed25519
*.asc

# Arquivos de credencial
credentials.json
credentials.yml
credentials.yaml
secrets.json
secrets.yml
secrets.yaml
service-account*.json
gcp-key*.json
aws-credentials
.aws/
.gcloud/

# Tokens / configs locais sensíveis
.npmrc.local
.netrc
.pgpass
.htpasswd
auth.json

# Supabase CLI local (mantém migrations versionadas)
supabase/.temp/
supabase/.branches/
```

### 2. Documentar o status do `.env` atual

Como o `.env` atual contém apenas valores públicos do Supabase (URL + anon key), ele **não representa risco** mesmo se já estiver no histórico do GitHub. Vou adicionar um comentário no topo do `.gitignore` explicando isso, e instruções caso o usuário queira purgar o arquivo do histórico.

### 3. (Opcional) Criar `.env.example`

Arquivo de referência para quem clonar o repo, listando os nomes das variáveis sem valores reais. Isso fica versionado e serve como documentação.

## Detalhes técnicos

- A sincronização Lovable ↔ GitHub respeita `.gitignore`, então a partir do próximo push o `.env` não será mais propagado.
- Se o `.env` já está em commits anteriores no GitHub, ele só pode ser removido do **histórico** via `git filter-repo` ou `git rm --cached .env` seguido de commit — operações que precisam ser feitas manualmente pelo usuário no clone local (Lovable não executa comandos git stateful). Como o conteúdo é público (anon key), isso é opcional.
- Segredos de runtime (SUPABASE_SERVICE_ROLE_KEY, LOVABLE_API_KEY, etc.) continuam no cofre do Lovable Cloud — nunca tocam o repo.

## Arquivos afetados

- `.gitignore` — expandido (patch)
- `.env.example` — novo (opcional)

## Não será feito

- Remover `.env` do histórico do Git (requer ação manual do usuário no terminal local).
- Mover segredos — eles já estão corretamente no cofre, não no código.
