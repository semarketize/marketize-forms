// Helpers de analytics — cálculos client-side a partir de submissions + form_views.
import type { FormField, FieldOption } from "@/lib/forms";
import { PRESET_OPTIONS_BY_TYPE } from "@/lib/presetOptions";

export interface ViewRow {
  id: string;
  session_id: string;
  utm: Record<string, string> | null;
  referrer: string | null;
  last_field_idx: number;
  completed: boolean;
  started_at: string;
  completed_at: string | null;
}

export interface SubmissionRow {
  id: string;
  score: number;
  started_at: string | null;
  completed_at: string;
  metadata: any;
}

export interface AnswerRow {
  field_id: string;
  value: any;
}

export interface FieldDistribution {
  field: FormField;
  total: number;
  // For choice/yes_no/scale/rating/nps: counts per option label
  counts: { label: string; count: number; value: string }[];
  // For numeric/text: optional aggregate
  numericAvg?: number;
  // For text: sample answers
  samples?: string[];
}

export function fmtDuration(ms: number): string {
  if (!isFinite(ms) || ms <= 0) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  if (m < 60) return rest ? `${m}min ${rest}s` : `${m}min`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}min`;
}

export function fieldLabel(f: FormField): string {
  return f.label?.trim() || `Pergunta ${f.position + 1}`;
}

function resolveOptionLabel(field: FormField, value: string): string {
  const preset: FieldOption[] = PRESET_OPTIONS_BY_TYPE[field.type]?.() || [];
  const all = [...preset, ...(field.options || [])];
  const found = all.find((o) => String(o.value) === String(value));
  return found?.label || String(value);
}

export function computeFieldDistribution(
  field: FormField,
  answers: AnswerRow[],
): FieldDistribution {
  const vals = answers.filter((a) => a.field_id === field.id).map((a) => a.value);
  const total = vals.length;
  const dist: FieldDistribution = { field, total, counts: [] };

  const choiceTypes = [
    "multiple_choice", "checkboxes", "dropdown", "yes_no",
    "age_range", "state_br", "region_br", "revenue_range",
    "seniority", "company_size", "rating", "nps", "scale",
  ];

  if (choiceTypes.includes(field.type)) {
    const map = new Map<string, number>();
    vals.forEach((v) => {
      const arr = Array.isArray(v) ? v : [v];
      arr.forEach((x) => {
        const key = x == null ? "—" : String(x);
        map.set(key, (map.get(key) || 0) + 1);
      });
    });
    dist.counts = Array.from(map.entries())
      .map(([value, count]) => ({ value, count, label: resolveOptionLabel(field, value) }))
      .sort((a, b) => b.count - a.count);
  } else if (["number", "currency", "rating", "nps", "scale"].includes(field.type)) {
    const nums = vals.map((v) => Number(v)).filter((n) => !Number.isNaN(n));
    if (nums.length > 0) dist.numericAvg = nums.reduce((s, n) => s + n, 0) / nums.length;
  } else {
    // text-like — keep up to 5 samples
    dist.samples = vals.filter((v) => typeof v === "string" && v).slice(0, 5).map(String);
  }
  return dist;
}

export interface FunnelStep {
  position: number;
  label: string;
  reached: number;
}

// Drop-off: para cada campo, quantas sessions alcançaram (last_field_idx >= position).
export function computeFunnel(fields: FormField[], views: ViewRow[]): FunnelStep[] {
  const sorted = [...fields].sort((a, b) => a.position - b.position);
  return sorted.map((f, i) => ({
    position: i,
    label: fieldLabel(f),
    reached: views.filter((v) => v.last_field_idx >= i || v.completed).length,
  }));
}

export function aggregateUtm(rows: { utm: any }[]) {
  const map = new Map<string, number>();
  rows.forEach((r) => {
    const src = r?.utm?.utm_source || "(direto)";
    map.set(src, (map.get(src) || 0) + 1);
  });
  return Array.from(map.entries())
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count);
}

export function avgFillTimeMs(subs: SubmissionRow[]): number {
  const diffs = subs
    .filter((s) => s.started_at && s.completed_at)
    .map((s) => new Date(s.completed_at).getTime() - new Date(s.started_at!).getTime())
    .filter((d) => d > 1000 && d < 1000 * 60 * 60 * 6);
  if (diffs.length === 0) return 0;
  return diffs.reduce((s, n) => s + n, 0) / diffs.length;
}

export function toCSV(rows: Record<string, any>[]): string {
  if (rows.length === 0) return "";
  const headerSet = new Set<string>();
  rows.forEach((r) => Object.keys(r).forEach((k) => headerSet.add(k)));
  const headers = Array.from(headerSet);
  const escape = (v: any) => {
    if (v == null) return "";
    const s = typeof v === "object" ? JSON.stringify(v) : String(v);
    if (/["\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  return [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\n");
}

export function downloadCSV(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}
