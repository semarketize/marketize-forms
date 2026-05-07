## Objetivo

Dar ao usuário **liberdade de customização visual estilo Typeform** para cada formulário: temas com cores e tipografia, fundos (sólido, gradiente, imagem com overlay), logo da marca, imagens por pergunta, layout (centrado, split, fundo de tela), botões e presets prontos. Tudo com **preview ao vivo** dentro do editor.

---

## 1. Modelo de dados (theme estendido)

Estender o objeto `forms.theme` (jsonb, sem migração de schema) para suportar:

```ts
theme: {
  preset?: string,                       // id de preset aplicado
  primary: string,                       // HSL "243 82% 62%"
  background: { 
    type: "color" | "gradient" | "image",
    color?: string,                       // HSL
    gradient?: { from: string; to: string; angle: number },
    image?: { url: string; blur: number; overlay: number; position: "cover"|"contain" }
  },
  text: { color: string; size: "sm"|"md"|"lg"|"xl" },
  font: { heading: string; body: string }, // Inter, Plus Jakarta, Playfair, JetBrains Mono…
  button: { 
    style: "solid"|"outline"|"soft", 
    radius: "none"|"sm"|"md"|"lg"|"full",
    color?: string                        // override da primary
  },
  layout: "centered" | "split-left" | "split-right" | "fullscreen-bg",
  logo?: { url: string; position: "top-left"|"top-center"|"top-right"; size: number },
  branding: { hideMarketize: boolean },   // remover footer
}
```

Adicionar a cada `form_fields.validation` (jsonb, sem migração):
- `image?: { url: string; layout: "left"|"right"|"top"|"background" }` — imagem da pergunta estilo Typeform.

## 2. Storage para assets de tema

Criar bucket **público** `form-assets` com RLS:
- `INSERT`/`UPDATE`/`DELETE`: dono do formulário (path `{user_id}/...`).
- `SELECT`: público (leitura aberta para servir nas páginas públicas).

Componente `<ImageUploader />` reutilizável que usa `supabase.storage.from("form-assets")`.

## 3. Nova aba "Design" no editor

Adicionar uma quarta aba ao topo do `FormEditor`:

```
[ Construir | Design | Compartilhar | Ajustes ]
```

A aba **Design** abre um layout 2 colunas:

- **Esquerda (380px)**: painel de customização com seções accordion:
  1. **Presets** — 8 temas prontos (Clean, Midnight, Sunset, Ocean, Forest, Mono, Pastel, Brand) aplicáveis em 1 clique.
  2. **Cores** — color pickers para `primary`, `text`, `background.color` (com mode color/gradient/imagem).
  3. **Plano de fundo** — abas Cor / Gradiente / Imagem. Em imagem: upload + slider de blur + slider de overlay escuro.
  4. **Tipografia** — selects para fonte de título e corpo (carregadas via Google Fonts on-demand), tamanho base.
  5. **Botões** — estilo (sólido/outline/soft), arredondamento.
  6. **Layout** — centered / split-left / split-right / fullscreen-bg (preview de cada um).
  7. **Logo** — upload + posição + tamanho.
  8. **Marca** — switch "Ocultar 'Feito com Marketize Forms'".

- **Direita (flex)**: **preview ao vivo em iframe** do `/embed/{slug}?preview=1`. Atualiza a cada mudança via postMessage (sem recarregar) ou a cada save.

## 4. Imagem por pergunta

Na aba Construir → painel direito (FieldProperties), adicionar seção "Mídia":
- Upload de imagem para o campo
- Select de layout: Esquerda / Direita / Topo / Fundo da tela
- Botão remover

## 5. Renderização (FormPublic)

Refatorar `FormPublic.tsx` para aplicar o tema:
- Aplicar `font-family` via `<style>` injetado e `<link>` para Google Fonts.
- Wrapper raiz recebe estilos de fundo (cor / `background-image` com gradient / imagem + overlay + blur via filter).
- Cores via CSS variables: `--primary`, `--foreground`, `--background-on-image`.
- Layout split: grid 2 colunas (texto + imagem do campo), fullscreen-bg: imagem do campo cobre toda a tela com pergunta em card.
- Botão usa variantes do tema (`rounded-full`, etc).
- Logo no canto configurado.
- Footer "Feito com Marketize Forms" condicional.

## 6. Defaults & migração soft

Não há migração SQL — `theme` continua jsonb. Adicionar normalizador em `src/lib/forms.ts`:

```ts
export function normalizeTheme(raw: any): Theme { /* aplica defaults */ }
```

Todos os pontos de leitura (FormPublic, preview, editor) chamam `normalizeTheme(form.theme)` para garantir compatibilidade com formulários antigos.

## 7. Presets

Arquivo `src/lib/themePresets.ts` com 8 presets nomeados (cada um define cores, fonte, fundo, botão, layout). Aplicar substitui o `theme` inteiro mantendo `logo` e imagens já enviadas.

---

## Arquivos a criar/editar

```text
Novos:
  src/lib/themePresets.ts
  src/components/form-design/DesignPanel.tsx
  src/components/form-design/BackgroundEditor.tsx
  src/components/form-design/ColorPicker.tsx
  src/components/form-design/FontPicker.tsx
  src/components/form-design/PresetGrid.tsx
  src/components/form-design/LivePreview.tsx        (iframe)
  src/components/form-design/ImageUploader.tsx
  
Editar:
  src/lib/forms.ts                                  (Theme type + normalizeTheme)
  src/pages/FormEditor.tsx                          (aba Design + Mídia em FieldProperties)
  src/pages/FormPublic.tsx                          (renderização temada + layouts)
  
Migração:
  + storage bucket form-assets (público) + RLS por owner
```

---

## Perguntas

1. **Fontes**: incluir só um set fixo de ~10 fontes do Google Fonts (Inter, Plus Jakarta, Playfair, DM Serif, Space Grotesk, JetBrains Mono, Manrope, Lora, Poppins, Raleway), ou quer um seletor mais aberto?
2. **Branding "Feito com Marketize"**: liberar ocultar para todos os usuários, ou só super admin?
3. **Biblioteca de imagens de fundo**: quer que eu inclua uma galeria de ~20 imagens prontas (gradients/abstratos) além do upload, estilo Typeform?
