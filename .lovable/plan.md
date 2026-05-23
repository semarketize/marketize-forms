# Fluidez no preenchimento — corrigir bug de validação e dar estímulos pra chegar até o fim

## 1. Bug: "campo obrigatório" aparece no primeiro clique de escolha única

### Causa
Em `src/pages/FormPublic.tsx`, campos como `multiple_choice`, `dropdown`, `yes_no`, etc. fazem:

```tsx
onClick={() => { onChange(opt.value); setTimeout(onSubmit, 200); }}
```

`onChange` chama `setAnswer` (que faz `setAnswers(...)`), mas o `onSubmit` (= função `next`) executa com a **closure antiga** — ainda lê `answers[current.id]` como vazio. Resultado: na 1ª seleção a `validate()` falha e mostra "Esta resposta é obrigatória"; na 2ª seleção o componente já re-renderizou com o valor da 1ª, então passa.

### Correção
Tornar a validação e o avanço **independentes do state**: receber o valor explicitamente.

- Refatorar `validate()` para aceitar um valor opcional: `validate(overrideValue?: any)`. Se passado, usa esse valor em vez de `answers[current.id]`.
- Refatorar `next()` para aceitar `overrideValue` e passar adiante.
- Em todos os botões que fazem auto-advance (`multiple_choice`, `dropdown`, presets de qualificação, `yes_no`, `rating`, `nps`, `scale`), passar o valor selecionado direto para `onSubmit`:
  ```tsx
  onClick={() => { onChange(opt.value); setTimeout(() => onSubmit(opt.value), 200); }}
  ```
- Ajustar `setAnswer` para também limpar erro (já faz). Garantir que ao selecionar qualquer opção em campo obrigatório o erro suma imediatamente, mesmo sem auto-advance.

## 2. Fluidez — estímulos pra chegar até o final

Mudanças pequenas, sem reescrever o fluxo:

- **Feedback visual ao selecionar**: micro-animação (escala leve + glow) no botão escolhido antes de avançar — usa só Tailwind/CSS, sem libs novas.
- **Transição entre perguntas**: fade + slide leve ao trocar de `idx` (já temos `framer-motion`/`tailwindcss-animate` no projeto — verificar e usar o que estiver disponível).
- **Indicador de progresso mais motivador**: na barra de progresso já existente, adicionar texto contextual:
  - até 33%: "Vamos começar 🚀"
  - 34–66%: "Você está indo bem"
  - 67–99%: "Quase lá!"
  - última pergunta: "Última pergunta ✨"
- **Contador "X de Y"** ao lado de "Pergunta N" para dar previsibilidade.
- **Botão "Continuar" com hover/active mais responsivo** (escala 0.98 no active).
- **Atalho Enter** já existe para texto — garantir que também funcione em `rating`/`scale` (selecionar com teclas 1-9).

## 3. Fora do escopo
- Gamificação pesada (badges, confete) — pode ser passo futuro se você quiser.
- Salvar progresso parcial / reabrir formulário no meio (precisa de tabela/lógica nova).
- Validação inline em tempo real para texto (email/CPF) enquanto digita — hoje valida só ao avançar; manter assim por enquanto.

## Arquivos
- **edit** `src/pages/FormPublic.tsx` — fix do validate/next + micro-melhorias de UX.
