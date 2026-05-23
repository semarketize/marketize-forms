// Opções pré-definidas para os campos de qualificação prontos.
import type { FieldOption } from "@/lib/forms";

const opt = (label: string, value: string): FieldOption => ({
  id: crypto.randomUUID(),
  label,
  value,
});

export const AGE_RANGE_OPTIONS: () => FieldOption[] = () => [
  opt("18 a 24 anos", "18_24"),
  opt("25 a 34 anos", "25_34"),
  opt("35 a 44 anos", "35_44"),
  opt("45 a 54 anos", "45_54"),
  opt("55 a 64 anos", "55_64"),
  opt("65 anos ou mais", "65_mais"),
];

export const STATE_BR_OPTIONS: () => FieldOption[] = () =>
  [
    ["Acre", "AC"], ["Alagoas", "AL"], ["Amapá", "AP"], ["Amazonas", "AM"],
    ["Bahia", "BA"], ["Ceará", "CE"], ["Distrito Federal", "DF"], ["Espírito Santo", "ES"],
    ["Goiás", "GO"], ["Maranhão", "MA"], ["Mato Grosso", "MT"], ["Mato Grosso do Sul", "MS"],
    ["Minas Gerais", "MG"], ["Pará", "PA"], ["Paraíba", "PB"], ["Paraná", "PR"],
    ["Pernambuco", "PE"], ["Piauí", "PI"], ["Rio de Janeiro", "RJ"], ["Rio Grande do Norte", "RN"],
    ["Rio Grande do Sul", "RS"], ["Rondônia", "RO"], ["Roraima", "RR"], ["Santa Catarina", "SC"],
    ["São Paulo", "SP"], ["Sergipe", "SE"], ["Tocantins", "TO"],
  ].map(([label, uf]) => opt(`${label} (${uf})`, uf.toLowerCase()));

export const REGION_BR_OPTIONS: () => FieldOption[] = () => [
  opt("Norte", "norte"),
  opt("Nordeste", "nordeste"),
  opt("Centro-Oeste", "centro_oeste"),
  opt("Sudeste", "sudeste"),
  opt("Sul", "sul"),
];

export const REVENUE_RANGE_OPTIONS: () => FieldOption[] = () => [
  opt("Até R$ 10 mil / mês", "ate_10k"),
  opt("R$ 10 mil a R$ 50 mil / mês", "10k_50k"),
  opt("R$ 50 mil a R$ 200 mil / mês", "50k_200k"),
  opt("R$ 200 mil a R$ 1 milhão / mês", "200k_1m"),
  opt("Acima de R$ 1 milhão / mês", "acima_1m"),
];

export const SENIORITY_OPTIONS: () => FieldOption[] = () => [
  opt("Estagiário(a)", "estagiario"),
  opt("Analista", "analista"),
  opt("Coordenador(a)", "coordenador"),
  opt("Gerente", "gerente"),
  opt("Diretor(a)", "diretor"),
  opt("C-Level / VP", "c_level"),
  opt("Sócio(a) / Fundador(a)", "socio"),
];

export const COMPANY_SIZE_OPTIONS: () => FieldOption[] = () => [
  opt("Apenas eu", "solo"),
  opt("2 a 10 pessoas", "2_10"),
  opt("11 a 50 pessoas", "11_50"),
  opt("51 a 200 pessoas", "51_200"),
  opt("201 a 1.000 pessoas", "201_1000"),
  opt("Mais de 1.000 pessoas", "1000_mais"),
];

export const PRESET_OPTIONS_BY_TYPE: Record<string, () => FieldOption[]> = {
  age_range: AGE_RANGE_OPTIONS,
  state_br: STATE_BR_OPTIONS,
  region_br: REGION_BR_OPTIONS,
  revenue_range: REVENUE_RANGE_OPTIONS,
  seniority: SENIORITY_OPTIONS,
  company_size: COMPANY_SIZE_OPTIONS,
};
