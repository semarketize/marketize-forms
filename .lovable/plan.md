# Criar formulários com IA

Adicionar um fluxo onde o usuário descreve o objetivo do formulário, conversa com a IA para refinar o briefing, e a IA gera o formulário completo (título, descrição, campos, opções, validações e pesos de score). O resultado abre no editor existente, onde tudo pode ser ajustado normalmente.

## Fluxo do usuário

1. Em **Formulários**, além de "Novo formulário" (em branco), aparece o botão destaque **"Criar com IA"**.
2. Abre um modal/página `/forms/new-ai` com chat:
   - Passo 1 (Briefing): usuário descreve o objetivo ("quero qualificar leads de imóveis de alto padrão"). A IA responde com 3–5 perguntas-chave (público, dados essenciais, critérios de qualificação, tom, CTA).
   - Passo 2 (Refino): usuário responde. Pode mandar mais mensagens livres. IA atualiza o entendimento.
   - Passo 3 (Gerar): botão "Gerar formulário". IA devolve estrutura completa em JSON.
3. Tela de **preview** mostra os campos gerados em lista, com botões: "Regenerar", "Ajustar com IA" (nova instrução de tweak), "Criar formulário".
4. Ao confirmar, o form e os campos são gravados no banco e o usuário vai para `/forms/:id/edit` — tudo editável como hoje (perguntas, opções, lógica, design, etc.).

## Backend (edge function)

Nova edge function `generate-form` (verify_jwt = true, requer usuário logado):

- Input: `{ mode: "brief" | "generate" | "tweak", messages: ChatMsg[], currentForm?: GeneratedForm, instruction?: string }`
- Usa **Lovable AI Gateway** com `google/gemini-3-flash-preview` (sem custo extra de chave).
- Para `generate` e `tweak`: usa **tool calling** para forçar saída estruturada conforme schema:
  ```
  { title, description, fields: [{ type, label, description?, placeholder?, required, options?: [{label,value}], score_weights?: {valor: peso}, validation? }] }
  ```
  Tipos permitidos: enum batendo com `FieldType` de `src/lib/forms.ts`.
- Para `brief`: resposta de texto normal (perguntas para o usuário).
- System prompt em português, instrui a IA a: gerar 5–15 campos, usar `welcome` no início e `thank_you` no fim quando fizer sentido, atribuir `score_weights` em campos de qualificação (multiple_choice/dropdown/yes_no/rating/nps), marcar email/telefone quando relevantes, escrever labels curtos.
- Trata 429/402 do gateway com mensagens claras.

## Frontend

Novos arquivos:
- `src/pages/FormAICreate.tsx` — tela de chat + preview + confirmação.
- `src/components/form-ai/BriefChat.tsx` — UI do chat (mensagens, input, loading).
- `src/components/form-ai/GeneratedFormPreview.tsx` — lista os campos gerados com ícones (reusa `FIELD_LIBRARY`), permite remover individualmente antes de salvar e tem botão "Ajustar com IA" (abre input para instrução tipo "adiciona pergunta de orçamento e remove a de profissão").
- `src/lib/aiFormSchema.ts` — tipos do JSON gerado + função `persistGeneratedForm(userId, generated)` que cria o registro em `forms` (slug aleatório, status `draft`) e faz `insert` dos `form_fields` na ordem.

Mudanças:
- `src/pages/Forms.tsx`: adicionar botão "Criar com IA" ao lado de "Novo formulário" e no estado vazio.
- `src/App.tsx`: rota `/forms/new-ai` protegida.

## Banco de dados

Nenhuma mudança de schema. Reaproveita `forms` e `form_fields` existentes. RLS já cobre (owner_id = auth.uid()).

## Pontos técnicos

- O JSON gerado pela IA é validado no frontend antes de persistir: tipos válidos, label não vazio, opções com `value` slug-safe (gerado a partir do label se a IA não mandar), `score_weights` com chaves batendo com `options[].value`.
- IDs de `options` gerados client-side via `crypto.randomUUID()`.
- Mensagens do chat ficam apenas em memória (não persiste histórico por enquanto, conforme padrão do projeto).
- Erros do gateway (429 rate-limit, 402 sem créditos) viram toasts amigáveis no frontend.

## Fora do escopo

- Persistir histórico de conversas com a IA.
- Gerar tema/cores com IA (design continua manual no editor).
- Sugestões inline de IA dentro do editor existente (pode vir num próximo passo).
