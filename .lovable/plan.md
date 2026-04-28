
# Marketize Forms — Plano de Construção

App SaaS standalone para criação de formulários inteligentes (estilo Typeform) com CRM de leads integrado. Autenticação, banco e design próprios, mas com identidade visual coerente com o ecossistema Marketize.

## 1. Identidade visual

Estilo inspirado no Typeform: clean, generoso em espaço em branco, tipografia grande, transições suaves, foco em uma pergunta por vez no preenchimento.

- Tipografia: Inter (UI) + tipografia display maior para perguntas do formulário
- Paleta clara com 1 cor primária vibrante (definida via design tokens HSL)
- Cantos arredondados, sombras sutis, animações de transição entre passos
- Modo claro como padrão; tudo via tokens semânticos no `index.css`

## 2. Autenticação (própria)

- Email + senha e Google (Lovable Cloud Auth)
- Tabela `profiles` (nome, avatar, empresa) ligada a `auth.users`
- Tabela `user_roles` separada (`admin`, `member`) com função `has_role` security definer
- Páginas: `/auth` (login + cadastro), `/reset-password`
- Trigger auto-cria profile no signup

## 3. Estrutura de dados

```text
profiles (id, full_name, company, avatar_url)
user_roles (user_id, role)
forms (id, owner_id, title, description, slug, status, theme, settings, created_at)
form_fields (id, form_id, order, type, label, placeholder, required, options jsonb, logic jsonb, score_weight)
form_submissions (id, form_id, lead_id, completed_at, metadata)
submission_answers (id, submission_id, field_id, value jsonb)
leads (id, owner_id, form_id, submission_id, name, email, phone, score, stage, tags[], notes, created_at)
lead_activities (id, lead_id, type, content, created_at)
webhooks (id, form_id, url, secret, active, events[])
webhook_deliveries (id, webhook_id, status, payload, response, attempted_at)
```

Todas as tabelas com RLS: dono (`owner_id = auth.uid()`) acessa as suas; submissions públicas via formulário publicado.

Bucket de storage `form-uploads` (privado, owner-scoped) para campos de upload.

## 4. Construtor de formulários (`/forms/:id/edit`)

Editor em três colunas: paleta de campos | canvas com lista ordenável | painel de propriedades.

Tipos de campo no MVP:
- Básicos: texto curto, texto longo, email, telefone, número
- Escolha: múltipla escolha, checkbox, dropdown, sim/não
- Avançados: data, upload de arquivo, rating (estrelas), NPS 0–10, escala linear
- Estruturais: tela de boas-vindas, tela de agradecimento, quebra de seção

Recursos:
- Drag-and-drop para reordenar
- Lógica condicional por campo: "se resposta X então pular para campo Y / mostrar campo Z"
- **Lead Score**: cada campo de escolha pode atribuir pesos por opção; o score final do lead é a soma ponderada (0–100), exibido no CRM
- Configurações: tema (cor primária por formulário), mensagem de agradecimento, redirect URL
- Preview ao vivo em painel lateral

## 5. Formulário público (`/f/:slug`)

Experiência Typeform-like:
- Uma pergunta por tela, transições animadas
- Atalhos de teclado (Enter para avançar, número para escolher opção)
- Barra de progresso
- Mobile-first
- Respeita lógica condicional
- Tela de agradecimento customizável
- Submissão grava `form_submissions` + `submission_answers` + cria/atualiza `lead` com score calculado
- Dispara webhooks ativos via edge function

Endpoint embed: `/embed/:slug` (sem chrome) para iframe.

## 6. CRM de leads integrado

Acessível em `/leads` e `/forms/:id/leads`.

**Visão Lista**: tabela com filtros (formulário, estágio, tags, score, período), busca, ordenação, ações em massa, exportação CSV.

**Visão Kanban**: colunas por estágio (Novo, Contatado, Qualificado, Proposta, Ganho, Perdido), arrastar para mover, contagem e soma de score por coluna.

**Detalhe do lead** (`/leads/:id`): dados de contato, score visual, tags editáveis, todas as respostas do formulário, timeline de atividades (mudanças de estágio, notas), bloco de anotações livres.

Lead score exibido como badge colorido (frio/morno/quente) baseado em faixas configuráveis.

## 7. Distribuição

- **Compartilhar**: link público `/f/:slug` + código embed iframe copiável
- **Webhooks**: gerenciamento por formulário (URL + secret HMAC), histórico de entregas com retry, edge function `dispatch-webhook`
- **CSV**: exportação de leads filtrados (gerada client-side)

## 8. Páginas e navegação

```text
/ ......................... landing pública (hero + features + CTA)
/auth ..................... login / cadastro
/reset-password ........... fluxo de recuperação
/dashboard ................ visão geral (forms ativos, leads recentes, stats)
/forms .................... lista de formulários
/forms/new ................ criar
/forms/:id/edit ........... construtor
/forms/:id/share .......... distribuição (link, embed, webhooks)
/forms/:id/leads .......... leads daquele formulário
/leads .................... CRM global (lista + kanban toggle)
/leads/:id ................ detalhe do lead
/settings ................. perfil, empresa
/f/:slug .................. formulário público
/embed/:slug .............. versão embed
```

App shell autenticado com sidebar (Dashboard, Formulários, Leads, Configurações).

## 9. Detalhes técnicos

- Lovable Cloud (Supabase) para auth, banco, storage e edge functions
- `dispatch-webhook` edge function com assinatura HMAC SHA-256
- Validação de inputs com Zod em todos os formulários (cliente) e nas edge functions
- React Hook Form + Zod no construtor e no preenchimento
- TanStack Query para cache de dados
- dnd-kit para drag-and-drop (campos do construtor e cards do Kanban)
- Componentes shadcn/ui já disponíveis
- Animações com Tailwind + Framer Motion (transições do formulário público)

## 10. Escopo do MVP (entrega inicial)

Esta primeira iteração entrega: auth, construtor com todos os tipos de campo + lógica condicional + lead score, formulário público animado, embed, CRM com lista + kanban + detalhe, webhooks, exportação CSV, landing.

Itens fora do MVP (próximas iterações se desejado): pontuação automática com IA, notificações por email a cada lead, templates de formulário, A/B testing, analytics avançado de funil, multi-membros por workspace.
