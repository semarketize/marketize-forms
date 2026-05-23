Vou corrigir dois pontos no editor de design dos formulários:

1. Fazer as alterações de design valerem de verdade
- Ajustar o salvamento do tema no `FormEditor` para atualizar o formulário com validação de dono também na aba Design.
- Garantir que mudanças de tipografia, cores, logo, fundo, botões e layout sejam persistidas no banco e reflitam no link público.
- Corrigir a aplicação da fonte de título no formulário público: hoje o tema carrega a fonte, mas vários títulos continuam presos em classes globais como `font-display`, então a troca pode não aparecer.
- Corrigir a pré-visualização para refletir exatamente o tema atual enquanto edita.

2. Melhorar a edição de cores
- Trocar o input textual atual em HSL por um campo em hexadecimal (`#RRGGBB`).
- Manter o seletor visual de cor clicável (`type=color`).
- Permitir digitar/colar o código hexadecimal manualmente.
- Converter internamente HEX para HSL antes de salvar, preservando o formato atual do tema e evitando migração de banco.
- Sincronizar o campo quando o valor externo muda, para presets e atualizações não deixarem o seletor desatualizado.

3. Ajustar estados e feedback
- Exibir erro amigável caso uma alteração de design não consiga salvar.
- Evitar que o usuário ache que salvou quando a atualização falhou.

Arquivos previstos:
- `src/components/form-design/ColorPicker.tsx`
- `src/pages/FormEditor.tsx`
- `src/pages/FormPublic.tsx`

Não será necessário alterar a estrutura do banco.