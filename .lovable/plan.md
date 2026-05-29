## Diagnóstico

A tela branca não é mais causada pelo iframe/CSP. Pelos prints, o erro real agora é React:

- `Rendered more hooks than during the previous render`
- origem: `FormPublic.tsx:113:52`

Isso acontece porque `FormPublic` chama `useMemo` depois de alguns `return` condicionais (`loading`, `!form`). Na primeira renderização alguns hooks não rodam; quando o formulário carrega, um hook extra passa a rodar e o React quebra a página inteira.

## Plano de correção

1. **Corrigir a ordem dos hooks em `FormPublic.tsx`**
   - Mover o cálculo de `closedReason` para antes de qualquer `return` condicional.
   - Garantir que todos os hooks do componente principal sejam chamados sempre na mesma ordem.

2. **Blindar o índice do campo atual**
   - Evitar `fields[idx]` inválido quando progresso salvo no `localStorage` aponta para um índice que não existe mais.
   - Ajustar/restaurar o índice para um valor seguro quando os campos carregarem ou mudarem.

3. **Melhorar fallback de erro visual**
   - Se o formulário carregar sem campo válido, mostrar uma mensagem amigável em vez de quebrar/ficar branco.

4. **Validar o resultado**
   - Conferir o console/runtime após a correção para garantir que o erro de hooks sumiu e que o formulário público volta a renderizar no preview e no link compartilhado.