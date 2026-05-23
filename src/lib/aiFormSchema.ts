import { supabase } from "@/integrations/supabase/client";
import { FieldType, FIELD_LIBRARY } from "@/lib/forms";

const VALID_TYPES = new Set(FIELD_LIBRARY.map((f) => f.type));

export interface GeneratedOption {
  label: string;
  value?: string;
}

export interface GeneratedField {
  type: FieldType;
  label: string;
  description?: string;
  placeholder?: string;
  required?: boolean;
  options?: GeneratedOption[];
  score_weights?: Record<string, number>;
  validation?: Record<string, any>;
}

export interface GeneratedForm {
  title: string;
  description?: string;
  fields: GeneratedField[];
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40) || `opt_${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeGeneratedForm(raw: any): GeneratedForm {
  if (!raw || typeof raw !== "object") throw new Error("Resposta inválida da IA");
  const title = String(raw.title || "Formulário sem título").slice(0, 200);
  const description = raw.description ? String(raw.description).slice(0, 500) : undefined;
  const fieldsRaw = Array.isArray(raw.fields) ? raw.fields : [];
  const fields: GeneratedField[] = fieldsRaw
    .filter((f: any) => f && VALID_TYPES.has(f.type) && f.label)
    .map((f: any) => {
      const out: GeneratedField = {
        type: f.type,
        label: String(f.label).slice(0, 300),
        required: !!f.required,
      };
      if (f.description) out.description = String(f.description).slice(0, 500);
      if (f.placeholder) out.placeholder = String(f.placeholder).slice(0, 200);
      if (Array.isArray(f.options) && f.options.length) {
        out.options = f.options
          .filter((o: any) => o && o.label)
          .map((o: any) => ({
            label: String(o.label).slice(0, 150),
            value: o.value ? slugify(String(o.value)) : slugify(String(o.label)),
          }));
      }
      if (f.score_weights && typeof f.score_weights === "object") {
        const sw: Record<string, number> = {};
        for (const [k, v] of Object.entries(f.score_weights)) {
          const num = Number(v);
          if (!Number.isNaN(num)) sw[slugify(k)] = num;
        }
        if (Object.keys(sw).length) out.score_weights = sw;
      }
      if (f.validation && typeof f.validation === "object") out.validation = f.validation;
      return out;
    });
  if (!fields.length) throw new Error("IA não retornou campos válidos");
  return { title, description, fields };
}

function fieldsToRows(formId: string, fields: GeneratedField[]) {
  return fields.map((f, i) => ({
    form_id: formId,
    position: i,
    type: f.type,
    label: f.label,
    description: f.description ?? null,
    placeholder: f.placeholder ?? null,
    required: !!f.required,
    options: (f.options || []).map((o) => ({
      id: crypto.randomUUID(),
      label: o.label,
      value: o.value || slugify(o.label),
    })),
    score_weights: f.score_weights || {},
    validation: f.validation || {},
    logic: [],
  }));
}

export async function persistGeneratedForm(userId: string, gen: GeneratedForm): Promise<string> {
  const slug = `f-${Math.random().toString(36).slice(2, 10)}`;
  const { data: form, error } = await supabase
    .from("forms")
    .insert({
      owner_id: userId,
      title: gen.title,
      description: gen.description ?? null,
      slug,
    })
    .select()
    .single();
  if (error || !form) throw new Error(error?.message || "Falha ao criar formulário");

  const rows = fieldsToRows(form.id, gen.fields);
  if (rows.length) {
    const { error: e2 } = await supabase.from("form_fields").insert(rows as any);
    if (e2) throw new Error(e2.message);
  }
  return form.id;
}

/** Replace ALL fields of an existing form with a new set (AI tweak). */
export async function replaceFormFields(formId: string, fields: GeneratedField[]): Promise<void> {
  if (!fields.length) throw new Error("Sem campos para aplicar");
  const { error: delErr } = await supabase.from("form_fields").delete().eq("form_id", formId);
  if (delErr) throw new Error(delErr.message);
  const rows = fieldsToRows(formId, fields);
  const { error: insErr } = await supabase.from("form_fields").insert(rows as any);
  if (insErr) throw new Error(insErr.message);
}

/** Serialize current editor state into the shape the AI tweak endpoint expects. */
export function formToGeneratedShape(
  form: { title?: string; description?: string | null },
  fields: Array<any>
): GeneratedForm {
  return {
    title: form.title || "Formulário",
    description: form.description || undefined,
    fields: fields.map((f) => ({
      type: f.type,
      label: f.label,
      description: f.description || undefined,
      placeholder: f.placeholder || undefined,
      required: !!f.required,
      options: Array.isArray(f.options) && f.options.length
        ? f.options.map((o: any) => ({ label: o.label, value: o.value }))
        : undefined,
      score_weights:
        f.score_weights && Object.keys(f.score_weights).length ? f.score_weights : undefined,
      validation: f.validation && Object.keys(f.validation).length ? f.validation : undefined,
    })),
  };
}

