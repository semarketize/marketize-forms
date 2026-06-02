export type FieldType =
  | "welcome" | "thank_you" | "section"
  | "short_text" | "long_text" | "email" | "phone" | "number"
  | "multiple_choice" | "checkboxes" | "dropdown" | "yes_no"
  | "date" | "file_upload" | "rating" | "nps" | "scale"
  // Mascarados / formatados
  | "currency" | "cpf" | "cnpj" | "cep" | "birth_date"
  // Qualificação pronta
  | "age_range" | "state_br" | "region_br" | "revenue_range" | "seniority" | "company_size"
  // Blocos de conteúdo
  | "image_block" | "video_block" | "transition";

// Tipos que NÃO coletam resposta — pular validação, score, lógica
export const NON_INPUT_FIELDS: FieldType[] = ["welcome", "thank_you", "section", "image_block", "video_block", "transition"];
export const isNonInput = (t: FieldType) => NON_INPUT_FIELDS.includes(t);

export interface FieldOption {
  id: string;
  label: string;
  value: string;
}

export interface FieldLogicRule {
  id: string;
  operator: "equals" | "not_equals" | "contains" | "greater_than" | "less_than" | "is_empty" | "is_not_empty";
  value: string;
  action: "jump_to" | "skip" | "end";
  targetFieldId?: string;
}

export interface FormField {
  id: string;
  form_id: string;
  position: number;
  type: FieldType;
  label: string;
  description: string | null;
  placeholder: string | null;
  required: boolean;
  options: FieldOption[];
  logic: FieldLogicRule[];
  score_weights: Record<string, number>;
  validation: Record<string, any>;
  created_at?: string;
}

// ----- Theme types -----
export type LayoutMode = "centered" | "split-left" | "split-right" | "fullscreen-bg";
export type ButtonStyle = "solid" | "outline" | "soft";
export type ButtonRadius = "none" | "sm" | "md" | "lg" | "full";
export type LogoPosition = "top-left" | "top-center" | "top-right";
export type Scale = "xs" | "sm" | "md" | "lg" | "xl";
export type BodyScale = "sm" | "md" | "lg";
export type Align = "left" | "center" | "right";
export type Density = "compact" | "comfortable" | "spacious";
export type MaxWidth = "sm" | "md" | "lg" | "xl" | "full";
export type VerticalAlign = "top" | "center";

export interface Theme {
  preset?: string;
  primary: string;
  background: {
    type: "color" | "gradient" | "image";
    color?: string;
    gradient?: { from: string; to: string; angle: number };
    image?: { url: string; blur: number; overlay: number; position: "cover" | "contain" };
  };
  text: { color: string; size: "sm" | "md" | "lg" | "xl" };
  font: { heading: string; body: string };
  button: { style: ButtonStyle; radius: ButtonRadius; color?: string };
  layout: LayoutMode;
  logo?: { url: string; position: LogoPosition; size: number };
  branding: { hideMarketize: boolean };
  // 🆕 Controles avançados de design
  typography?: { headingScale: Scale; bodyScale: BodyScale; align: Align };
  spacing?: { density: Density; maxWidth: MaxWidth };
  verticalAlign?: VerticalAlign;
  mobile?: { headingScale?: Scale; bodyScale?: BodyScale; density?: Density; align?: Align };
}

export const DEFAULT_THEME: Theme = {
  primary: "243 82% 62%",
  background: { type: "color", color: "0 0% 100%" },
  text: { color: "222 47% 11%", size: "md" },
  font: { heading: "Plus Jakarta Sans", body: "Inter" },
  button: { style: "solid", radius: "lg" },
  layout: "centered",
  branding: { hideMarketize: false },
  typography: { headingScale: "md", bodyScale: "md", align: "left" },
  spacing: { density: "comfortable", maxWidth: "md" },
  verticalAlign: "center",
};

export function normalizeTheme(raw: any): Theme {
  if (!raw) return DEFAULT_THEME;
  return {
    preset: raw.preset,
    primary: raw.primary || DEFAULT_THEME.primary,
    background:
      raw.background && typeof raw.background === "object"
        ? { ...DEFAULT_THEME.background, ...raw.background }
        : { type: "color", color: raw.background || DEFAULT_THEME.background.color },
    text: { ...DEFAULT_THEME.text, ...(raw.text || {}) },
    font: { ...DEFAULT_THEME.font, ...(raw.font || {}) },
    button: { ...DEFAULT_THEME.button, ...(raw.button || {}) },
    layout: raw.layout || DEFAULT_THEME.layout,
    logo: raw.logo,
    branding: { ...DEFAULT_THEME.branding, ...(raw.branding || {}) },
    typography: { ...DEFAULT_THEME.typography!, ...(raw.typography || {}) },
    spacing: { ...DEFAULT_THEME.spacing!, ...(raw.spacing || {}) },
    verticalAlign: raw.verticalAlign || DEFAULT_THEME.verticalAlign,
    mobile: raw.mobile,
  };
}

// Mapeamentos de escala → classes Tailwind (mobile-first; usa breakpoint xs/sm)
export const HEADING_SCALE_MAP: Record<Scale, string> = {
  xs: "text-lg xs:text-xl sm:text-2xl md:text-3xl",
  sm: "text-xl xs:text-2xl sm:text-3xl md:text-4xl",
  md: "text-2xl xs:text-3xl sm:text-4xl md:text-5xl",
  lg: "text-3xl xs:text-4xl sm:text-5xl md:text-6xl",
  xl: "text-4xl xs:text-5xl sm:text-6xl md:text-7xl",
};
export const SUBHEADING_SCALE_MAP: Record<Scale, string> = {
  xs: "text-base sm:text-lg md:text-xl",
  sm: "text-lg sm:text-xl md:text-2xl",
  md: "text-xl sm:text-2xl md:text-3xl",
  lg: "text-2xl sm:text-3xl md:text-4xl",
  xl: "text-3xl sm:text-4xl md:text-5xl",
};
export const BODY_SCALE_MAP: Record<BodyScale, string> = {
  sm: "text-sm sm:text-base",
  md: "text-base sm:text-lg",
  lg: "text-lg sm:text-xl",
};
export const DENSITY_PAD_MAP: Record<Density, string> = {
  compact: "px-3 xs:px-4 sm:px-6 py-4 sm:py-6",
  comfortable: "px-4 xs:px-5 sm:px-6 py-6 sm:py-12",
  spacious: "px-5 xs:px-6 sm:px-10 py-10 sm:py-16",
};
export const DENSITY_GAP_MAP: Record<Density, string> = {
  compact: "mb-3 sm:mb-4",
  comfortable: "mb-5 sm:mb-6",
  spacious: "mb-7 sm:mb-10",
};
export const MAX_WIDTH_MAP: Record<MaxWidth, string> = {
  sm: "max-w-md",
  md: "max-w-2xl",
  lg: "max-w-3xl",
  xl: "max-w-5xl",
  full: "max-w-full",
};
export const ALIGN_TEXT_MAP: Record<Align, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};
export const ALIGN_JUSTIFY_MAP: Record<Align, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

export const RADIUS_MAP: Record<ButtonRadius, string> = {
  none: "0px",
  sm: "4px",
  md: "8px",
  lg: "12px",
  full: "9999px",
};

export const FIELD_LIBRARY: { type: FieldType; label: string; icon: string; group: string }[] = [
  { type: "welcome", label: "Tela de boas-vindas", icon: "Sparkles", group: "Estrutura" },
  { type: "section", label: "Quebra de seção", icon: "Minus", group: "Estrutura" },
  { type: "transition", label: "Tela de transição", icon: "Hourglass", group: "Estrutura" },
  { type: "thank_you", label: "Tela de agradecimento", icon: "CheckCircle2", group: "Estrutura" },

  { type: "image_block", label: "Imagem (bloco)", icon: "Image", group: "Conteúdo" },
  { type: "video_block", label: "Vídeo embed", icon: "Video", group: "Conteúdo" },

  { type: "short_text", label: "Texto curto", icon: "Type", group: "Básicos" },
  { type: "long_text", label: "Texto longo", icon: "AlignLeft", group: "Básicos" },
  { type: "email", label: "Email", icon: "Mail", group: "Básicos" },
  { type: "phone", label: "Telefone (com bandeira)", icon: "Phone", group: "Básicos" },
  { type: "number", label: "Número", icon: "Hash", group: "Básicos" },

  { type: "multiple_choice", label: "Múltipla escolha", icon: "CircleDot", group: "Escolha" },
  { type: "checkboxes", label: "Caixas de seleção", icon: "CheckSquare", group: "Escolha" },
  { type: "dropdown", label: "Lista suspensa", icon: "ChevronDown", group: "Escolha" },
  { type: "yes_no", label: "Sim ou Não", icon: "ToggleLeft", group: "Escolha" },

  { type: "cpf", label: "CPF", icon: "IdCard", group: "Identificação" },
  { type: "cnpj", label: "CNPJ", icon: "Building2", group: "Identificação" },
  { type: "cep", label: "CEP", icon: "MapPin", group: "Identificação" },
  { type: "birth_date", label: "Data de nascimento", icon: "Cake", group: "Identificação" },
  { type: "currency", label: "Valor monetário", icon: "DollarSign", group: "Identificação" },

  { type: "age_range", label: "Faixa etária", icon: "Users", group: "Qualificação" },
  { type: "state_br", label: "Estado (BR)", icon: "Map", group: "Qualificação" },
  { type: "region_br", label: "Região (BR)", icon: "Compass", group: "Qualificação" },
  { type: "revenue_range", label: "Faixa de faturamento", icon: "TrendingUp", group: "Qualificação" },
  { type: "seniority", label: "Cargo / Senioridade", icon: "Briefcase", group: "Qualificação" },
  { type: "company_size", label: "Tamanho da empresa", icon: "Building", group: "Qualificação" },

  { type: "date", label: "Data", icon: "Calendar", group: "Avançados" },
  { type: "file_upload", label: "Upload de arquivo", icon: "Upload", group: "Avançados" },
  { type: "rating", label: "Avaliação (estrelas)", icon: "Star", group: "Avançados" },
  { type: "nps", label: "NPS (0–10)", icon: "Gauge", group: "Avançados" },
  { type: "scale", label: "Escala linear", icon: "BarChart3", group: "Avançados" },
];

export const FIELD_LABELS: Record<FieldType, string> = Object.fromEntries(
  FIELD_LIBRARY.map((f) => [f.type, f.label])
) as Record<FieldType, string>;

export const HAS_OPTIONS: FieldType[] = [
  "multiple_choice", "checkboxes", "dropdown",
  "age_range", "state_br", "region_br", "revenue_range", "seniority", "company_size",
];
export const SCOREABLE: FieldType[] = [
  "multiple_choice", "checkboxes", "dropdown", "yes_no", "rating", "nps", "scale",
  "age_range", "state_br", "region_br", "revenue_range", "seniority", "company_size",
];

export const STAGES = [
  { value: "new", label: "Novo", color: "bg-blue-500" },
  { value: "contacted", label: "Contatado", color: "bg-violet-500" },
  { value: "qualified", label: "Qualificado", color: "bg-amber-500" },
  { value: "proposal", label: "Proposta", color: "bg-orange-500" },
  { value: "won", label: "Ganho", color: "bg-emerald-500" },
  { value: "lost", label: "Perdido", color: "bg-rose-500" },
] as const;

export function defaultFieldValues(type: FieldType): Partial<FormField> {
  const base = { required: false, options: [], logic: [], score_weights: {}, validation: {}, description: null, placeholder: null };
  switch (type) {
    case "welcome":
      return { ...base, label: "Bem-vindo!", description: "Clique em começar para responder" };
    case "thank_you":
      return { ...base, label: "Obrigado pela resposta!", description: "Em breve entraremos em contato" };
    case "section":
      return { ...base, label: "Nova seção" };
    case "transition":
      return { ...base, label: "Vamos seguir!", description: "Estamos preparando as próximas perguntas para você." };
    case "image_block":
      return { ...base, label: "Imagem", description: null, validation: { layout: "full" } };
    case "video_block":
      return { ...base, label: "Assista antes de continuar", validation: { autoplay: false } };
    case "multiple_choice":
    case "dropdown":
      return { ...base, label: "Escolha uma opção", options: [
        { id: crypto.randomUUID(), label: "Opção 1", value: "opcao_1" },
        { id: crypto.randomUUID(), label: "Opção 2", value: "opcao_2" },
      ]};
    case "checkboxes":
      return { ...base, label: "Selecione todas que se aplicam", options: [
        { id: crypto.randomUUID(), label: "Opção 1", value: "opcao_1" },
        { id: crypto.randomUUID(), label: "Opção 2", value: "opcao_2" },
      ]};
    case "yes_no":
      return { ...base, label: "Sim ou não?" };
    case "rating":
      return { ...base, label: "Como você avalia?", validation: { max: 5 } };
    case "nps":
      return { ...base, label: "De 0 a 10, quanto você recomendaria?" };
    case "scale":
      return { ...base, label: "Escolha um valor", validation: { min: 1, max: 10 } };
    case "email":
      return { ...base, label: "Qual é o seu email?", placeholder: "voce@empresa.com", required: true };
    case "phone":
      return { ...base, label: "Qual é o seu telefone?", required: true, validation: { country: "BR" } };
    case "short_text":
      return { ...base, label: "Qual é o seu nome?" };
    case "long_text":
      return { ...base, label: "Conte-nos mais", placeholder: "Digite aqui..." };
    case "number":
      return { ...base, label: "Informe um número" };
    case "date":
      return { ...base, label: "Selecione uma data" };
    case "file_upload":
      return { ...base, label: "Anexe um arquivo" };
    // ----- Mascarados -----
    case "cpf":
      return { ...base, label: "Qual é o seu CPF?", placeholder: "000.000.000-00" };
    case "cnpj":
      return { ...base, label: "Qual é o CNPJ da empresa?", placeholder: "00.000.000/0000-00" };
    case "cep":
      return { ...base, label: "Qual é o seu CEP?", placeholder: "00000-000" };
    case "birth_date":
      return { ...base, label: "Qual é a sua data de nascimento?", placeholder: "DD/MM/AAAA" };
    case "currency":
      return { ...base, label: "Qual o valor?", placeholder: "R$ 0,00", validation: { currency: "BRL" } };
    // ----- Qualificação com opções pré-definidas (preenchidas pelo editor) -----
    case "age_range":
      return { ...base, label: "Qual a sua faixa etária?" };
    case "state_br":
      return { ...base, label: "Em qual estado você está?" };
    case "region_br":
      return { ...base, label: "Em qual região do Brasil você está?" };
    case "revenue_range":
      return { ...base, label: "Qual o faturamento mensal da empresa?" };
    case "seniority":
      return { ...base, label: "Qual o seu cargo atual?" };
    case "company_size":
      return { ...base, label: "Quantas pessoas trabalham na empresa?" };
    default:
      return { ...base, label: "Pergunta" };
  }
}

// Compute lead score from answers
export function computeScore(fields: FormField[], answers: Record<string, any>): number {
  let total = 0;
  for (const field of fields) {
    const ans = answers[field.id];
    const weights = field.score_weights || {};
    if (ans == null) continue;
    if (Array.isArray(ans)) {
      for (const v of ans) total += Number(weights[v] || 0);
    } else if (typeof ans === "number") {
      total += Number(weights[String(ans)] || 0);
    } else {
      total += Number(weights[String(ans)] || 0);
    }
  }
  return Math.max(0, Math.min(100, Math.round(total)));
}

// Find next visible field index based on logic.
// Supports actions: "jump_to" (go to specific field), "end" (finish form),
// "skip" (skip the NEXT field — useful for "if answered X, don't show next question").
export function nextFieldIndex(fields: FormField[], currentIdx: number, answers: Record<string, any>): number {
  const current = fields[currentIdx];
  if (!current) return currentIdx + 1;
  const ans = answers[current.id];
  let skipNext = false;
  for (const rule of current.logic || []) {
    const match = evaluateRule(rule, ans);
    if (!match) continue;
    if (rule.action === "jump_to" && rule.targetFieldId) {
      const idx = fields.findIndex((f) => f.id === rule.targetFieldId);
      if (idx > -1) return idx;
    }
    if (rule.action === "end") return fields.length;
    if (rule.action === "skip") skipNext = true;
  }
  return currentIdx + (skipNext ? 2 : 1);
}

function evaluateRule(rule: FieldLogicRule, answer: any): boolean {
  if (rule.operator === "is_empty") return answer == null || answer === "" || (Array.isArray(answer) && answer.length === 0);
  if (rule.operator === "is_not_empty") return !(answer == null || answer === "" || (Array.isArray(answer) && answer.length === 0));
  if (answer == null) return false;
  const aStr = Array.isArray(answer) ? answer.join(",") : String(answer);
  const v = rule.value;
  switch (rule.operator) {
    case "equals": return Array.isArray(answer) ? answer.includes(v) : aStr === v;
    case "not_equals": return Array.isArray(answer) ? !answer.includes(v) : aStr !== v;
    case "contains": return aStr.toLowerCase().includes(v.toLowerCase());
    case "greater_than": return Number(answer) > Number(v);
    case "less_than": return Number(answer) < Number(v);
  }
  return false;
}

export function scoreColor(score: number) {
  if (score >= 70) return "bg-emerald-500/15 text-emerald-700 border-emerald-500/30";
  if (score >= 40) return "bg-amber-500/15 text-amber-700 border-amber-500/30";
  return "bg-slate-500/15 text-slate-600 border-slate-500/30";
}

export function scoreLabel(score: number) {
  if (score >= 70) return "Quente";
  if (score >= 40) return "Morno";
  return "Frio";
}
