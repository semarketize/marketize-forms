## Contexto

Hoje o usuário consegue editar manualmente qualquer formulário (inclusive os gerados por IA) em `/forms/:id/edit` — todos vivem nas mesmas tabelas `forms` / `form_fields`. O que falta é o **assistente de IA dentro do editor**, para fazer ajustes finos por linguagem natural (ex.: "adicione campo de orçamento", "torne o telefone obrigatório", "remova a tela de boas-vindas", "deixe o tom mais formal"). Hoje o "Ajustar com IA" só existe na tela de criação inicial (`FormAICreate`), antes de salvar.

## O que será implementado

### 1. Botão "Ajustar com IA" no FormEditor
- Adicionar botão com ícone Sparkles na barra superior do `FormEditor`, ao lado de "Preview" / "Publicar".
- Visível apenas na aba **Construir** (não faz sentido em Design/Compartilhar/Ajustes).
- Abre um Dialog modal.

### 2. Dialog de ajuste por IA
- Textarea grande com placeholder de exemplos ("Adicione campo de orçamento mensal entre 5k e 50k", "Remova a tela de boas-vindas", "Deixe todos os campos obrigatórios exceto telefone").
- Chips com sugestões rápidas (3-4 atalhos).
- Botão "Aplicar ajuste" com estado de loading.
- Aviso: "A IA vai reescrever a estrutura. Você pode desfazer cancelando antes de salvar."

### 3. Fluxo de aplicação
1. Monta `currentForm` a partir do estado atual (title, description, fields convertidos para o formato esperado pela IA).
2. Chama `generate-form` em modo `tweak` com `instruction`.
3. Recebe nova estrutura, sanitiza via `sanitizeGeneratedForm`.
4. Mostra **preview do diff** num segundo passo do Dialog: lista de campos resultantes com marcações "novo", "alterado", "removido" comparando por label/tipo.
5. Usuário confirma "Aplicar" → sincroniza no banco; ou "Descartar".

### 4. Sincronização no banco
- Atualiza `forms.title` e `forms.description` se mudaram.
- Para `form_fields`: estratégia simples e segura — `DELETE` todos os fields antigos do form e `INSERT` os novos com posições sequenciais (reusa lógica de `persistGeneratedForm`, extraindo helper compartilhado).
- Tudo dentro de um único fluxo otimista: atualiza UI primeiro, reverte em caso de erro.

### 5. Tratamento de erros
- 429 / 402 do gateway → toasts amigáveis ("Limite temporário", "Créditos esgotados").
- Falha de IA → mantém estado anterior, mostra erro.
- Validação: se a IA retornar 0 campos ou inválido, bloqueia aplicação.

## Detalhes técnicos

### Arquivos alterados
- `src/lib/aiFormSchema.ts` — extrair `replaceFormFields(formId, fields)` reusável (DELETE + INSERT em lote) e adicionar `formToGeneratedShape(form, fields)` para serializar o estado atual no formato que a IA espera.
- `src/pages/FormEditor.tsx` — adicionar botão, estado do dialog, handler `applyAITweak`.
- (Opcional) `src/components/form-ai/AITweakDialog.tsx` — novo componente isolado para não inflar `FormEditor`.

### Backend
- **Sem alterações**: a edge function `generate-form` já suporta `mode: "tweak"` com `currentForm` + `instruction` e já valida JWT autenticado.

### Banco de dados
- Sem migrações. Usa as tabelas e RLS existentes (`forms`, `form_fields` já restritos por `owner_id`).

### Fora de escopo
- Edição inline campo-a-campo via IA (ex.: "ajuste só este campo"). Esta versão reescreve o formulário inteiro a partir da instrução.
- Histórico/undo persistente. Cancelar antes de confirmar é o único "desfazer".
- Ajustes de tema/cores por IA (segue manual no painel Design).
