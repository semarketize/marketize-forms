Vou ampliar os tipos de campo do formulário com máscaras inteligentes e uma biblioteca de templates prontos. Tudo segue compatível com os formulários que já existem.

## 1. Telefone com bandeira de país

Substituir o input simples de telefone por um campo internacional:
- Seletor de país com bandeira, prefixo (+55) e busca por nome.
- Brasil (🇧🇷) selecionado por padrão.
- Máscara automática conforme o país escolhido (ex.: `(11) 99999-9999` para BR, `(555) 123-4567` para US).
- Validação por país (quantidade mínima/máxima de dígitos).
- Armazena o número no formato internacional E.164 (`+5511999999999`) para ser útil em CRM/WhatsApp.
- Mostra a bandeira selecionada também na pré-visualização do editor.

## 2. Novos campos com máscara

Adicionar à biblioteca de campos:
- **Moeda / Faturamento** — formatação automática com separador de milhar e decimal, símbolo configurável (R$, US$, €). Padrão BRL.
- **CPF** — máscara `000.000.000-00` + validação de dígitos verificadores.
- **CNPJ** — máscara `00.00.000/0000-00` + validação.
- **CEP** — máscara `00000-000` (sem busca automática nesta fase para manter escopo).
- **Data de nascimento** — máscara `DD/MM/AAAA`.
- **Número com máscara customizada** — usuário define o padrão (avançado).

## 3. Novos campos de escolha úteis

- **Faixa etária** — múltipla escolha pronta (`18-24`, `25-34`, `35-44`, `45-54`, `55-64`, `65+`).
- **Estado (UF)** — dropdown com os 27 estados brasileiros.
- **Região do Brasil** — Norte, Nordeste, Centro-Oeste, Sudeste, Sul.
- **Faixa de faturamento** — múltipla escolha (`Até R$ 10k/mês`, `R$ 10k–50k`, `R$ 50k–200k`, `R$ 200k–1M`, `Acima de R$ 1M`).
- **Cargo / Senioridade** — Estagiário, Analista, Coordenador, Gerente, Diretor, C-Level, Sócio/Dono.
- **Tamanho da empresa** — faixas de número de funcionários.

Esses ficam num novo grupo "Qualificação" na biblioteca lateral.

## 4. Templates de formulário prontos

Na tela "Criar formulário", ao lado de "Criar com IA" e "Em branco", adicionar uma seção **Templates**:
- Qualificação de leads B2B
- Captação imobiliária
- Inscrição em evento / curso
- Pesquisa NPS
- Cadastro de newsletter
- Briefing de cliente

Cada template já cria o formulário com os campos relevantes, incluindo os novos tipos com máscara.

## 5. Editor — propriedades dos novos campos

No painel direito, adicionar controles específicos por tipo:
- Telefone → seletor de país padrão.
- Moeda → moeda padrão, casas decimais.
- Máscara customizada → input do padrão (`#` = dígito, `A` = letra).

## 6. Compatibilidade

- Os campos já existentes continuam funcionando idênticos.
- A IA (`generate-form`) passa a conhecer os novos tipos no schema, podendo sugerí-los quando o briefing pedir telefone/faturamento/idade etc.
- Validações rodam tanto no formulário público (UX imediato) quanto no envio (estrutura já valida tipo no servidor).

## Detalhes técnicos

- Telefone usa a lib `react-phone-number-input` + `libphonenumber-js` (compactas, padrão da indústria, sem dependência externa de API).
- Máscaras genéricas via `imask` ou implementação leve própria; vou avaliar tamanho e usar a opção mais leve sem perder funcionalidade.
- Novos `FieldType`s adicionados em `src/lib/forms.ts`, com `defaultFieldValues` e validação. Renderização em `FormPublic.tsx` e propriedades em `FormEditor.tsx`. Templates em novo `src/lib/formTemplates.ts`. Schema da IA atualizado em `src/lib/aiFormSchema.ts` e na edge function `generate-form`.
- Sem migração de banco: os novos tipos são armazenados como string em `form_fields.type` (coluna já é enum no banco — vou adicionar os novos valores ao enum `field_type` via migração curta).

## Fora do escopo desta etapa

- Busca de endereço por CEP via API externa.
- Validações sofisticadas tipo IE estadual.
- Upload de imagem como template.