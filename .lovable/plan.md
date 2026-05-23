# Modal "Ajustar com IA" — versão conversacional e granular

## Problemas atuais
- Modal mostra um "diff bruto" pouco visual e sem hierarquia.
- Quando a IA muda mais coisas do que pedimos, não dá pra reclamar — só Aplicar ou Voltar.
- Não dá pra mirar num campo específico; toda alteração é no formulário inteiro.

## Objetivo
Transformar o diálogo em uma conversa de refinamento, com escopo claro (formulário todo ou um campo) e visual mais polido.

## Mudanças

### 1. Escopo do ajuste (no topo do modal)
Dois modos selecionáveis em pílulas:
- **Formulário todo** (atual) — reescreve a estrutura completa.
- **Campo específico** — usuário escolhe um campo do formulário num seletor; a IA só altera aquele campo (label, tipo, opções, obrigatório, descrição, lógica). Os demais ficam intactos.

Quando aberto a partir do botão de um card de campo (futuro botão "✨" no campo, opcional nesta entrega), já vem pré-selecionado o campo específico.

### 2. Chat de refinamento (substitui o fluxo "Voltar / Aplicar")
Após a primeira proposta da IA, o modal vira um chat:
- Histórico de mensagens (user / assistant) com a proposta atual sempre visível ao lado/abaixo como "preview".
- Caixa de texto fixa no rodapé com placeholder: *"Não gostei do campo X, mantenha só os outros"* / *"Tire o campo de orçamento"* / *"Refaça só a pergunta 3"*.
- Botões de feedback rápido em cada mudança proposta: **Manter / Descartar** (✓ / ✕). Descartar individualmente remove só aquela alteração da proposta antes de aplicar — sem nova chamada à IA.
- Botão **"Refinar com IA"** envia o feedback textual + a proposta atual + lista de mudanças descartadas pelo usuário pra IA gerar uma nova versão.
- Botão **"Aplicar tudo"** confirma e salva.

### 3. Visual mais polido do diff
Substituir a `Card` simples por uma lista agrupada:
- Seção **Adicionados** (verde suave, ícone +)
- Seção **Removidos** (vermelho suave, ícone −, riscado)
- Seção **Mantidos** (colapsada por padrão, mostrar "+ N campos mantidos")
- Cada item mostra: número de ordem, ícone do tipo de campo (do `FIELD_LIBRARY`), label, badge do tipo, e ✓/✕ para aceitar/descartar individualmente.
- Mudanças de título/descrição do formulário aparecem como itens próprios no topo, também descartáveis.

### 4. Edge function `generate-form` (modo tweak)
Adicionar contexto extra na chamada:
- `scope`: `"form" | "field"`
- `targetFieldId`: quando scope = field
- `conversationHistory`: array com `{role, content}` de toda a conversa
- `previousProposal`: a última proposta que a IA gerou
- `rejectedChanges`: lista de alterações que o usuário descartou (para a IA não repeti-las)

System prompt atualizado pra: respeitar escopo, considerar histórico, evitar mudanças não pedidas, e responder com uma breve frase de explicação além da estrutura (mostrada no chat como mensagem do assistant).

## Arquivos
- **edit** `src/components/form-ai/AITweakDialog.tsx` — reescrita completa pro novo fluxo conversacional.
- **new** `src/components/form-ai/ChangeList.tsx` — lista de mudanças agrupada com aceitar/descartar.
- **edit** `supabase/functions/generate-form/index.ts` — aceitar scope, histórico, proposta anterior e rejeições.
- **edit** `src/pages/FormEditor.tsx` — passar prop opcional `initialTargetFieldId` quando o modal for aberto a partir de um campo (botão "✨" no card de campo fica como melhoria opcional desta entrega).

## Fora do escopo
- Streaming de tokens no chat (mantém request/response normal).
- Histórico persistente da conversa entre sessões — vive só enquanto o modal está aberto.
- Undo após aplicar (já existe versionamento básico no projeto).
