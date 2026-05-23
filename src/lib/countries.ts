// Lista enxuta de países com bandeira, código DDI e máscara nacional.
// Brasil sempre primeiro (default).
export interface Country {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  flag: string; // emoji
  dial: string; // ex: "+55"
  mask: string; // # = dígito
}

export const COUNTRIES: Country[] = [
  { code: "BR", name: "Brasil", flag: "🇧🇷", dial: "+55", mask: "(##) #####-####" },
  { code: "US", name: "Estados Unidos", flag: "🇺🇸", dial: "+1", mask: "(###) ###-####" },
  { code: "PT", name: "Portugal", flag: "🇵🇹", dial: "+351", mask: "### ### ###" },
  { code: "AR", name: "Argentina", flag: "🇦🇷", dial: "+54", mask: "## ####-####" },
  { code: "MX", name: "México", flag: "🇲🇽", dial: "+52", mask: "## #### ####" },
  { code: "CL", name: "Chile", flag: "🇨🇱", dial: "+56", mask: "# #### ####" },
  { code: "CO", name: "Colômbia", flag: "🇨🇴", dial: "+57", mask: "### ### ####" },
  { code: "UY", name: "Uruguai", flag: "🇺🇾", dial: "+598", mask: "#### ####" },
  { code: "PY", name: "Paraguai", flag: "🇵🇾", dial: "+595", mask: "### ######" },
  { code: "PE", name: "Peru", flag: "🇵🇪", dial: "+51", mask: "### ### ###" },
  { code: "ES", name: "Espanha", flag: "🇪🇸", dial: "+34", mask: "### ### ###" },
  { code: "FR", name: "França", flag: "🇫🇷", dial: "+33", mask: "# ## ## ## ##" },
  { code: "IT", name: "Itália", flag: "🇮🇹", dial: "+39", mask: "### ### ####" },
  { code: "DE", name: "Alemanha", flag: "🇩🇪", dial: "+49", mask: "#### #######" },
  { code: "GB", name: "Reino Unido", flag: "🇬🇧", dial: "+44", mask: "#### ######" },
  { code: "CA", name: "Canadá", flag: "🇨🇦", dial: "+1", mask: "(###) ###-####" },
  { code: "JP", name: "Japão", flag: "🇯🇵", dial: "+81", mask: "##-####-####" },
  { code: "CN", name: "China", flag: "🇨🇳", dial: "+86", mask: "### #### ####" },
  { code: "AU", name: "Austrália", flag: "🇦🇺", dial: "+61", mask: "### ### ###" },
  { code: "AE", name: "Emirados Árabes", flag: "🇦🇪", dial: "+971", mask: "## ### ####" },
  { code: "IN", name: "Índia", flag: "🇮🇳", dial: "+91", mask: "##### #####" },
];

export const DEFAULT_COUNTRY: Country = COUNTRIES[0];

export const getCountry = (code?: string | null): Country =>
  COUNTRIES.find((c) => c.code === (code || "").toUpperCase()) || DEFAULT_COUNTRY;
