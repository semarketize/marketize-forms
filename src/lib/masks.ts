// Utilitários de máscara — usados nos campos com formatação.

/** Aplica uma máscara com `#` como placeholder de dígito ao valor cru. */
export function applyDigitMask(raw: string, mask: string): string {
  const digits = (raw || "").replace(/\D/g, "");
  let out = "";
  let i = 0;
  for (const ch of mask) {
    if (i >= digits.length) break;
    if (ch === "#") {
      out += digits[i];
      i++;
    } else {
      out += ch;
    }
  }
  return out;
}

export const onlyDigits = (s: string) => (s || "").replace(/\D/g, "");

/** Conta quantos `#` existem na máscara (= comprimento esperado de dígitos). */
export const maskCapacity = (mask: string) => (mask.match(/#/g) || []).length;

// -------- CPF --------
export const MASK_CPF = "###.###.###-##";

export function isValidCPF(raw: string): boolean {
  const cpf = onlyDigits(raw);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  const calc = (slice: number) => {
    let sum = 0;
    for (let i = 0; i < slice; i++) sum += parseInt(cpf[i]) * (slice + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return calc(9) === parseInt(cpf[9]) && calc(10) === parseInt(cpf[10]);
}

// -------- CNPJ --------
export const MASK_CNPJ = "##.###.###/####-##";

export function isValidCNPJ(raw: string): boolean {
  const cnpj = onlyDigits(raw);
  if (cnpj.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(cnpj)) return false;
  const calc = (slice: number) => {
    const weights = slice === 12
      ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
      : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < slice; i++) sum += parseInt(cnpj[i]) * weights[i];
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return calc(12) === parseInt(cnpj[12]) && calc(13) === parseInt(cnpj[13]);
}

// -------- CEP --------
export const MASK_CEP = "#####-###";
export const isValidCEP = (raw: string) => onlyDigits(raw).length === 8;

// -------- Data nascimento --------
export const MASK_BIRTH = "##/##/####";

export function isValidBirth(raw: string): boolean {
  const d = onlyDigits(raw);
  if (d.length !== 8) return false;
  const day = +d.slice(0, 2);
  const month = +d.slice(2, 4);
  const year = +d.slice(4, 8);
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  if (year < 1900 || year > new Date().getFullYear()) return false;
  const dt = new Date(year, month - 1, day);
  return dt.getDate() === day && dt.getMonth() === month - 1 && dt.getFullYear() === year;
}

// -------- Moeda --------
const CURRENCY_LOCALE: Record<string, string> = {
  BRL: "pt-BR",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
};

export const CURRENCY_OPTIONS: { code: string; symbol: string; label: string }[] = [
  { code: "BRL", symbol: "R$", label: "Real (R$)" },
  { code: "USD", symbol: "$", label: "Dólar (US$)" },
  { code: "EUR", symbol: "€", label: "Euro (€)" },
  { code: "GBP", symbol: "£", label: "Libra (£)" },
];

/** Formata um valor numérico em centavos -> string com símbolo. */
export function formatCurrency(cents: number, currency = "BRL"): string {
  const locale = CURRENCY_LOCALE[currency] || "pt-BR";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format((cents || 0) / 100);
}

/** Lê digitação livre e devolve o total em centavos (inteiro). */
export function parseCurrencyInput(raw: string): number {
  const digits = onlyDigits(raw);
  if (!digits) return 0;
  return parseInt(digits, 10);
}
