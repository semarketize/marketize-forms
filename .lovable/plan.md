# Marketize CRM — Roadmap completo em fases

Transformação do produto atual (Marketize Forms) em **Marketize CRM**: uma plataforma de captação → qualificação → atendimento → conversão, com formulários, pipeline de vendas, WhatsApp Cloud API e chatbot híbrido (fluxo + IA).

A entrega é **fase a fase**, cada uma usável em produção antes de avançar. Confirme o início da Fase 1 e seguimos.

---

## Fase 1 — Rebrand + Fundação CRM

Objetivo: trocar identidade e preparar o esqueleto de dados do CRM sem quebrar formulários.

- **Rebrand para "Marketize CRM"**: logo, título, meta tags, landing, sidebar, e-mails.
- **Nova navegação**: Dashboard · Leads · Contatos · Empresas · Pipeline · Formulários · Atendimento · Automações · Relatórios · Configurações.
- **Modelo de dados base**:
  - `companies` (empresas/contas)
  - `contacts` (pessoas, vinculadas a empresa opcional)
  - Migrar `leads` atual para se relacionar com `contact_id` + `company_id` (mantém compatibilidade com formulários).
  - `lead_sources` (origem: formulário, WhatsApp, anúncio, manual, importação).
- **Captura de UTMs em todo lead**: já temos no formulário, expandir para qualquer ponto de entrada e persistir em `contacts.first_touch` / `last_touch`.
- **Importação CSV** de contatos/empresas.

## Fase 2 — Pipeline de Vendas (Deals/Kanban)

- Múltiplos **pipelines** com **estágios customizáveis** por usuário (ex: Novo → Qualificado → Proposta → Ganho/Perdido).
- **Deals** (negócios): valor, moeda, probabilidade, data prevista, dono, contato, empresa, origem.
- **Kanban drag-and-drop** com filtros (dono, origem, período, valor).
- **Visão lista** + colunas customizáveis + busca.
- **Forecast**: soma ponderada por estágio.
- **Motivos de perda** configuráveis.
- Lead vindo de formulário pode ser **convertido em Deal** com 1 clique.

## Fase 3 — Atividades, Tarefas e Timeline

- **Atividades**: ligação, reunião, e-mail, tarefa, nota.
- **Timeline unificada** por contato/empresa/deal (tudo que aconteceu em ordem).
- **Tarefas com vencimento**, lembretes e visão "Minhas tarefas hoje".
- **Calendário** mensal/semanal.
- **Menções** (@usuario) em notas.
- **Anexos** (reaproveita bucket de Storage).

## Fase 4 — WhatsApp Cloud API (Meta)

Cada cliente conecta o **próprio App Meta**.

- Tela **Canais → WhatsApp** com formulário para credenciais por número:
  - Phone Number ID, WABA ID, Access Token (permanente), App Secret, Verify Token.
  - Tokens **criptografados** (pgcrypto) por usuário; nunca expostos no frontend.
- **Webhook único** (`/functions/v1/wa-webhook`) que:
  - Valida assinatura `X-Hub-Signature-256` com o App Secret do dono daquele Phone Number ID.
  - Recebe mensagens, status (sent/delivered/read), reações.
  - Cria/atualiza contato automaticamente; associa ao lead/deal existente pelo telefone.
- **Inbox de Atendimento** estilo chat:
  - Lista de conversas (não lidas, atribuídas a mim, todas).
  - Painel da conversa + painel lateral do contato/deal.
  - Enviar texto, mídia, **templates aprovados**, respostas rápidas.
  - Janela 24h: aviso visual + obriga template quando expirada.
- **UTM de origem por conversa**: captura de `wa.me?text=...utm...` e short-links próprios.
- **Atribuição** de conversa a usuário, transferência, tags.

## Fase 5 — Chatbot (Fluxo + IA)

- **Construtor visual de fluxo** (drag-and-drop) com nós:
  - Mensagem · Pergunta · Botões · Lista · Condicional · Captura (salva em campo do contato) · Tag · Atribuir humano · Webhook · Aguardar.
- **Fallback IA** (Lovable AI) quando nenhuma regra casa:
  - Base de conhecimento por workspace (upload de PDF/URL → embeddings).
  - Tom configurável; escala para humano por intenção/sentimento.
- **Gatilhos**: primeira mensagem, palavra-chave, horário comercial, fora do horário.
- **Métricas do bot**: resolvidas pelo bot vs. escaladas, tempo médio.

## Fase 6 — Automações (Workflows "se X então Y")

- Editor visual de regras: **Trigger → Condições → Ações**.
- Triggers: novo lead, mudança de estágio, tag adicionada, formulário respondido, mensagem WA recebida, tempo parado em estágio.
- Ações: criar tarefa, mover deal, enviar template WA, enviar e-mail, atribuir dono, chamar webhook, atualizar campo.
- Execução em background com fila e logs auditáveis.

## Fase 7 — Relatórios e Analytics CRM

- Dashboard executivo: leads no período, conversão por estágio, ticket médio, ciclo de vendas, ranking por vendedor, origem (UTM/canal).
- Relatórios de WhatsApp: TMR (tempo médio de resposta), volume, CSAT.
- Relatórios de formulários (já existem) integrados.
- Exportação CSV/PDF e **resumo executivo gerado por IA**.

## Fase 8 — Multi-usuário, Permissões e Billing

- **Workspaces/Times**: convidar membros, papéis (Admin, Gestor, Vendedor, Atendente).
- **Permissões**: ver só meus deals/contatos, ver do time, ver tudo.
- **Auditoria** (quem mudou o quê).
- **Planos e limites** (preparar para comercialização).

---

## Detalhes técnicos (resumo para o time)

- **Stack**: continua React + Vite + Tailwind + Supabase (Lovable Cloud) + Edge Functions Deno.
- **DB**: novas tabelas `companies`, `contacts`, `pipelines`, `pipeline_stages`, `deals`, `activities`, `tasks`, `notes`, `tags`, `channels`, `wa_credentials` (cifrada), `wa_conversations`, `wa_messages`, `wa_templates`, `chatbots`, `chatbot_nodes`, `kb_documents`, `kb_chunks` (pgvector), `automations`, `automation_runs`, `workspaces`, `workspace_members`, `audit_log`. Todas com RLS + GRANTs já no mesmo migration.
- **Segurança**: tokens Meta cifrados com `pgcrypto` usando chave em secret (`WA_ENC_KEY`); webhook valida HMAC; rate limit por número.
- **IA**: Lovable AI Gateway (`google/gemini-3.5-flash` para chatbot, `gemini-2.5-pro` para resumos).
- **Embeddings**: pgvector para base de conhecimento do bot.
- **Realtime**: Supabase Realtime para inbox de atendimento e kanban colaborativo.
- **Filas/Automações**: tabela `automation_runs` + cron (`pg_cron` + `pg_net`) chamando edge function executora.

---

## Próximo passo

Aprovando este roadmap, **inicio a Fase 1 (Rebrand + Fundação CRM)** já no próximo turno: rebrand visual, nova navegação e migration de `companies` + `contacts` + relacionamento com `leads`, mantendo formulários 100% funcionais.

Quer ajustar algo do escopo antes de eu começar a Fase 1?