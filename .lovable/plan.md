# Plano: Responsividade + Preview Multi-Device + Controles de Design

## 1. Revisar mobile (tipografia, contraste, toque)
Em `src/pages/FormPublic.tsx`:
- Garantir alvos de toque ≥ 44px (botões de opção, NPS, escala, estrelas) com `min-h-11 min-w-11`.
- Reduzir hierarquia tipográfica em telas pequenas (`xs`/`sm`): h1 `text-2xl sm:text-3xl md:text-5xl`, descrições `text-sm sm:text-base`.
- Contraste: trocar `text-muted-foreground/50` por tokens semânticos com contraste AA.
- Inputs com `text-base` no mobile (evita zoom iOS), padding `px-3 py-3`.
- Adicionar breakpoint `xs` (custom 380px) no `tailwind.config.ts` para telas pequenas.

## 2. Preview multi-device dentro do app
Em `src/components/form-design/LivePreview.tsx`:
- Adicionar toolbar com 3 botões: Desktop (100%), Tablet (768px), Mobile (390px).
- O iframe é redimensionado e centralizado dentro do container com moldura tipo "device frame".
- Botão "Abrir em nova aba" mantendo o tamanho escolhido.

## 3. Breakpoints & espaçamentos
- `tailwind.config.ts`: adicionar `screens.xs: "380px"`.
- Em `FormPublic.tsx`, revisar `px-4 xs:px-5 sm:px-6` e `gap` consistentes.
- CTAs full-width no mobile (`w-full sm:w-auto`).

## 4. Novos controles de design
Expandir `Theme` em `src/lib/forms.ts` com:
- `typography`: `headingScale` (xs/sm/md/lg/xl), `bodyScale` (sm/md/lg), `align` ("left"|"center"|"right").
- `spacing`: `density` ("compact"|"comfortable"|"spacious"), `maxWidth` ("sm"|"md"|"lg"|"xl"|"full").
- `verticalAlign`: "top"|"center" (posição do bloco na viewport).
- `mobile`: overrides opcionais `{ headingScale, bodyScale, density }`.

Em `src/components/form-design/DesignPanel.tsx`:
- Nova aba/seção **Layout & Tipografia** com sliders/selects para essas opções.
- Aba **Mobile** com overrides específicos.

Em `FormPublic.tsx`:
- Aplicar tokens do tema: classes derivadas dos campos novos (mapeamento de escalas → tailwind class strings).
- Usar `verticalAlign` para `justify-start` vs `justify-center` no container.
- Aplicar `maxWidth` ao wrapper de conteúdo.

## Detalhes técnicos
- Helper `themeToClasses(theme, isMobile)` em `src/lib/forms.ts` retornando `{ container, heading, body, input, button }` com classes resolvidas.
- `normalizeTheme` ganha defaults para os novos campos (retrocompatível).
- LivePreview emite postMessage para atualizar tema sem recarregar (já recarrega via key, manter).

## Fora do escopo
- Não mexer em lógica de submissão, scoring ou analytics.
- Não alterar schema do banco (tema é JSON).
