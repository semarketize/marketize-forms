## Objetivo
Permitir ditado por voz nos campos de prompt da IA (criar formulário e ajustar com IA), com pedido de permissão de microfone na primeira vez.

## Abordagem
Usar a **Web Speech API nativa do navegador** (`SpeechRecognition`) — gratuita, sem backend, suporta pt-BR e tem ótima latência. Funciona em Chrome, Edge, Safari (iOS 14.5+) e Opera. Fallback gracioso em navegadores sem suporte (botão fica oculto/desabilitado com tooltip).

> Caso prefira transcrição via ElevenLabs (mais precisa, funciona em qualquer navegador, mas consome créditos), me avise — posso trocar.

## Componente novo
Criar `src/components/form-ai/VoiceDictateButton.tsx`:
- Botão ícone de microfone (do `lucide-react`), posicionado dentro/ao lado do `Textarea`.
- Estados visuais: idle, gravando (pulsando em vermelho/primário), processando.
- Ao clicar:
  1. Verifica suporte do `SpeechRecognition` / `webkitSpeechRecognition`.
  2. Solicita permissão via `navigator.mediaDevices.getUserMedia({ audio: true })` para garantir o prompt nativo do navegador (libera os tracks logo depois).
  3. Em caso de negação, mostra `toast` explicando como habilitar.
  4. Inicia reconhecimento com `lang="pt-BR"`, `continuous=true`, `interimResults=true`.
- Conforme fala, **anexa o texto transcrito ao valor atual do textarea** (via callback `onTranscript(text, isFinal)`), preservando o que o usuário já digitou.
- Clique novamente para parar. Para automaticamente após silêncio prolongado ou erro.
- Acessibilidade: `aria-label`, `aria-pressed`, atalho `Alt+M` (opcional).

## Integração
1. **`src/pages/FormAICreate.tsx`** — adicionar `<VoiceDictateButton>` ao lado dos dois `Textarea` (linhas 220 e 279).
2. **`src/components/form-ai/AITweakDialog.tsx`** — adicionar `<VoiceDictateButton>` no `Textarea` da linha 629.

Em todos os casos: o botão fica posicionado no canto inferior direito do textarea (overlay absoluto) para não ocupar espaço extra. Texto ditado é acrescentado ao final do conteúdo atual, com espaço separador.

## Detalhes técnicos
- Tipos do `SpeechRecognition` não vêm com TypeScript; declarar interface mínima local ou usar `any` tipado.
- Salvar preferência "já concedeu permissão" no `localStorage` apenas como hint visual (a permissão real é controlada pelo navegador).
- Usar tokens semânticos do design system (sem cores hardcoded). Estado "gravando" usa `bg-destructive` com animação `animate-pulse`.
- Microcopy em pt-BR: tooltip "Ditar por voz", durante gravação "Ouvindo… clique para parar".

## Fora do escopo
- Comandos de voz (ex.: "apagar último campo") — apenas transcrição.
- Transcrição server-side (ElevenLabs) — pode ser adicionada depois se necessário.