import { useEffect, useState, useRef, useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ArrowRight, ArrowDown, Check, Star, AlertCircle } from "lucide-react";
import { FormField, computeScore, nextFieldIndex, normalizeTheme, Theme, RADIUS_MAP } from "@/lib/forms";
import { FONTS } from "@/lib/themePresets";
import { cn } from "@/lib/utils";

interface Props { embed?: boolean }

const FormPublic = ({ embed = false }: Props) => {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState<any>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [loading, setLoading] = useState(true);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewTheme = useMemo(() => {
    const raw = searchParams.get("t");
    if (!raw) return null;
    try { return normalizeTheme(JSON.parse(raw)); } catch { return null; }
  }, [searchParams]);
  const isPreview = searchParams.get("preview") === "1";

  useEffect(() => {
    if (!slug) return;
    (async () => {
      const { data: f } = await supabase.rpc("get_public_form", { _slug: slug });
      const formRow = Array.isArray(f) ? f[0] : f;
      if (!formRow) { setLoading(false); return; }
      setForm(formRow);
      const { data: fs } = await supabase.rpc("get_public_form_fields", { _form_id: formRow.id });
      setFields((fs || []) as any);
      setLoading(false);
    })();
  }, [slug]);

  const theme: Theme = useMemo(
    () => previewTheme || normalizeTheme(form?.theme),
    [form, previewTheme]
  );

  // Load Google Fonts dynamically
  useEffect(() => {
    const fams = [theme.font.heading, theme.font.body]
      .filter((f) => FONTS.some((x) => x.value === f))
      .map((f) => f.replace(/ /g, "+") + ":wght@400;500;600;700");
    if (fams.length === 0) return;
    const id = "form-fonts";
    let link = document.getElementById(id) as HTMLLinkElement;
    if (!link) {
      link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }
    link.href = `https://fonts.googleapis.com/css2?${fams.map((f) => `family=${f}`).join("&")}&display=swap`;
  }, [theme.font.heading, theme.font.body]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!form) return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center"><AlertCircle className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
        <h1 className="font-display text-2xl mb-2">Formulário não encontrado</h1>
        <p className="text-muted-foreground">Verifique o link ou peça um novo ao remetente.</p>
      </div>
    </div>
  );

  if (done) return <ThankYou form={form} />;
  if (fields.length === 0) return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <p className="text-muted-foreground">Este formulário ainda não tem campos.</p>
    </div>
  );

  const current = fields[idx];
  const isLast = idx >= fields.length - 1;
  const progress = ((idx + 1) / fields.length) * 100;

  const setAnswer = (val: any) => {
    setAnswers((a) => ({ ...a, [current.id]: val }));
    setError(null);
  };

  const validate = (): boolean => {
    if (!current.required) return true;
    if (["welcome", "thank_you", "section"].includes(current.type)) return true;
    const a = answers[current.id];
    if (a == null || a === "" || (Array.isArray(a) && a.length === 0)) {
      setError("Esta resposta é obrigatória");
      return false;
    }
    if (current.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(a))) {
      setError("Email inválido"); return false;
    }
    return true;
  };

  const next = async () => {
    if (!validate()) return;
    if (current.type === "thank_you" || isLast) {
      await submit();
      return;
    }
    const n = nextFieldIndex(fields, idx, answers);
    if (n >= fields.length) await submit();
    else setIdx(n);
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      const score = computeScore(fields, answers);
      // Extract contact data
      let name = "", email = "", phone = "";
      for (const f of fields) {
        const v = answers[f.id];
        if (!v) continue;
        if (f.type === "email" && !email) email = String(v);
        else if (f.type === "phone" && !phone) phone = String(v);
        else if (f.type === "short_text" && !name && /nome/i.test(f.label)) name = String(v);
      }
      if (!name) {
        const firstText = fields.find((f) => f.type === "short_text" && answers[f.id]);
        if (firstText) name = String(answers[firstText.id]);
      }

      const { data: sub, error: subErr } = await supabase.from("form_submissions").insert({
        form_id: form.id, score, metadata: { userAgent: navigator.userAgent.slice(0, 200) },
      }).select().single();
      if (subErr) throw subErr;

      const ansRows = Object.entries(answers).map(([field_id, value]) => ({
        submission_id: sub.id, field_id, value: value as any,
      }));
      if (ansRows.length > 0) await supabase.from("submission_answers").insert(ansRows);

      await supabase.from("leads").insert({
        owner_id: form.owner_id, form_id: form.id, submission_id: sub.id,
        name: name || null, email: email || null, phone: phone || null, score,
      });

      // Fire-and-forget webhook dispatch
      try {
        await supabase.functions.invoke("dispatch-webhook", {
          body: { form_id: form.id, submission_id: sub.id, answers, score, name, email, phone },
        });
      } catch (_) {}

      if (form.settings?.redirectUrl) {
        window.location.href = form.settings.redirectUrl;
        return;
      }
      setDone(true);
    } catch (e: any) {
      setError(e.message || "Erro ao enviar");
    } finally {
      setSubmitting(false);
    }
  };

  const back = () => { if (idx > 0) setIdx(idx - 1); setError(null); };

  return (
    <div className={cn("min-h-screen flex flex-col", !embed && "bg-background")}>
      {form.settings?.showProgress !== false && (
        <div className="h-1 bg-muted">
          <motion.div className="h-full bg-primary" initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 0.3 }} />
        </div>
      )}
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <AnimatePresence mode="wait">
          <motion.div key={current.id}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
            className="w-full max-w-2xl">
            <FieldRenderer field={current} value={answers[current.id]} onChange={setAnswer} onSubmit={next} index={idx} />
            {error && <p className="text-sm text-destructive mt-3 flex items-center gap-1.5"><AlertCircle className="h-4 w-4" />{error}</p>}
            <div className="mt-8 flex items-center gap-3">
              <Button onClick={next} disabled={submitting} size="lg" className="h-12 px-6 text-base shadow-glow">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                  <>
                    {current.type === "welcome" ? "Começar" : isLast ? "Enviar" : "OK"}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
              {!["welcome"].includes(current.type) && (
                <span className="text-xs text-muted-foreground">pressione <kbd className="px-1.5 py-0.5 rounded border border-border bg-muted text-[10px]">Enter ↵</kbd></span>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      {!embed && (
        <footer className="py-4 text-center">
          <p className="text-xs text-muted-foreground">Feito com <span className="font-medium">Marketize Forms</span></p>
        </footer>
      )}
      {idx > 0 && (
        <div className="fixed bottom-6 right-6 flex flex-col gap-1">
          <Button variant="secondary" size="icon" onClick={back} className="h-9 w-9 rounded-full"><ArrowDown className="h-4 w-4 rotate-180" /></Button>
        </div>
      )}
    </div>
  );
};

const FieldRenderer = ({ field, value, onChange, onSubmit, index }: any) => {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  useEffect(() => { inputRef.current?.focus(); }, [field.id]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && field.type !== "long_text") {
      e.preventDefault(); onSubmit();
    }
  };

  if (field.type === "welcome") {
    return (
      <div className="text-center">
        <h1 className="font-display text-5xl md:text-6xl mb-4 leading-tight">{field.label}</h1>
        {field.description && <p className="text-lg text-muted-foreground">{field.description}</p>}
      </div>
    );
  }
  if (field.type === "section") {
    return (
      <div className="text-center border-y border-border py-12">
        <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Seção</p>
        <h2 className="font-display text-4xl">{field.label}</h2>
      </div>
    );
  }
  if (field.type === "thank_you") {
    return (
      <div className="text-center">
        <Check className="h-12 w-12 text-primary mx-auto mb-4" />
        <h1 className="font-display text-5xl mb-3">{field.label}</h1>
        {field.description && <p className="text-lg text-muted-foreground">{field.description}</p>}
      </div>
    );
  }

  const Header = (
    <div className="mb-6">
      <p className="text-sm text-muted-foreground mb-2">Pergunta {index + 1} {field.required && <span className="text-destructive">*</span>}</p>
      <h2 className="font-display text-3xl md:text-4xl leading-tight mb-2">{field.label}</h2>
      {field.description && <p className="text-muted-foreground">{field.description}</p>}
    </div>
  );

  switch (field.type) {
    case "short_text":
    case "email":
    case "phone":
    case "number":
      return (
        <div>{Header}
          <Input ref={inputRef as any} type={field.type === "number" ? "number" : field.type === "email" ? "email" : "text"}
            placeholder={field.placeholder || "Digite sua resposta"} value={value || ""} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey}
            className="text-2xl h-14 border-0 border-b-2 border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary" />
        </div>
      );
    case "long_text":
      return (
        <div>{Header}
          <Textarea ref={inputRef as any} placeholder={field.placeholder || "Digite sua resposta"} value={value || ""} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey}
            className="text-lg min-h-[120px] border-2 border-border rounded-xl focus-visible:ring-0 focus-visible:border-primary" />
        </div>
      );
    case "multiple_choice":
    case "dropdown":
      return (
        <div>{Header}
          <div className="space-y-2">
            {field.options.map((opt: any, i: number) => (
              <button key={opt.id} onClick={() => { onChange(opt.value); setTimeout(onSubmit, 200); }}
                className={cn("w-full text-left p-4 rounded-xl border-2 transition-all flex items-center gap-3 group",
                  value === opt.value ? "border-primary bg-primary-soft" : "border-border hover:border-primary/50 hover:bg-muted/40")}>
                <span className="h-6 w-6 rounded-md border-2 border-current flex items-center justify-center text-xs font-medium opacity-60">{String.fromCharCode(65 + i)}</span>
                <span className="flex-1">{opt.label}</span>
                {value === opt.value && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
          </div>
        </div>
      );
    case "checkboxes": {
      const arr: string[] = Array.isArray(value) ? value : [];
      const toggle = (v: string) => onChange(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
      return (
        <div>{Header}
          <div className="space-y-2">
            {field.options.map((opt: any, i: number) => {
              const sel = arr.includes(opt.value);
              return (
                <button key={opt.id} onClick={() => toggle(opt.value)}
                  className={cn("w-full text-left p-4 rounded-xl border-2 transition-all flex items-center gap-3",
                    sel ? "border-primary bg-primary-soft" : "border-border hover:border-primary/50")}>
                  <span className={cn("h-5 w-5 rounded border-2 flex items-center justify-center", sel ? "bg-primary border-primary" : "border-current opacity-60")}>
                    {sel && <Check className="h-3 w-3 text-primary-foreground" />}
                  </span>
                  <span className="flex-1">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }
    case "yes_no":
      return (
        <div>{Header}
          <div className="grid grid-cols-2 gap-3">
            {[{ v: "yes", l: "Sim" }, { v: "no", l: "Não" }].map((o) => (
              <button key={o.v} onClick={() => { onChange(o.v); setTimeout(onSubmit, 200); }}
                className={cn("p-6 rounded-xl border-2 text-lg font-medium transition-all",
                  value === o.v ? "border-primary bg-primary-soft" : "border-border hover:border-primary/50")}>{o.l}</button>
            ))}
          </div>
        </div>
      );
    case "rating": {
      const max = field.validation?.max || 5;
      return (
        <div>{Header}
          <div className="flex gap-2">
            {Array.from({ length: max }).map((_, i) => (
              <button key={i} onClick={() => onChange(i + 1)} className="p-1 transition-transform hover:scale-110">
                <Star className={cn("h-12 w-12 transition-colors", (value || 0) > i ? "fill-primary text-primary" : "text-muted-foreground/30")} />
              </button>
            ))}
          </div>
        </div>
      );
    }
    case "nps":
      return (
        <div>{Header}
          <div className="grid grid-cols-11 gap-1.5">
            {Array.from({ length: 11 }).map((_, i) => (
              <button key={i} onClick={() => { onChange(i); setTimeout(onSubmit, 200); }}
                className={cn("aspect-square rounded-lg border-2 font-medium transition-all",
                  value === i ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/50")}>{i}</button>
            ))}
          </div>
          <div className="flex justify-between text-xs text-muted-foreground mt-2"><span>Nada provável</span><span>Muito provável</span></div>
        </div>
      );
    case "scale": {
      const min = field.validation?.min || 1;
      const max = field.validation?.max || 10;
      return (
        <div>{Header}
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: max - min + 1 }).map((_, i) => {
              const v = min + i;
              return (
                <button key={v} onClick={() => { onChange(v); setTimeout(onSubmit, 200); }}
                  className={cn("h-12 w-12 rounded-lg border-2 font-medium",
                    value === v ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/50")}>{v}</button>
              );
            })}
          </div>
        </div>
      );
    }
    case "date":
      return (
        <div>{Header}
          <Input type="date" value={value || ""} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey}
            className="text-xl h-14 max-w-xs" />
        </div>
      );
    case "file_upload":
      return (
        <div>{Header}
          <FileUpload value={value} onChange={onChange} />
        </div>
      );
    default:
      return <div>{Header}<Input value={value || ""} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey} /></div>;
  }
};

const FileUpload = ({ value, onChange }: { value: any; onChange: (v: any) => void }) => {
  const [uploading, setUploading] = useState(false);
  const handle = async (file: File) => {
    setUploading(true);
    const path = `public/${crypto.randomUUID()}-${file.name}`;
    const { error } = await supabase.storage.from("form-uploads").upload(path, file);
    setUploading(false);
    if (error) return;
    onChange({ path, name: file.name, size: file.size });
  };
  return (
    <label className="block border-2 border-dashed border-border rounded-xl p-8 text-center cursor-pointer hover:border-primary transition-colors">
      <input type="file" className="hidden" onChange={(e) => e.target.files?.[0] && handle(e.target.files[0])} />
      {uploading ? <Loader2 className="h-6 w-6 animate-spin mx-auto" /> :
        value ? <p className="text-sm">{value.name} ✓</p> : <p className="text-muted-foreground">Clique para selecionar um arquivo</p>}
    </label>
  );
};

const ThankYou = ({ form }: any) => (
  <div className="min-h-screen flex items-center justify-center p-6">
    <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }} className="text-center max-w-lg">
      <div className="h-16 w-16 rounded-full bg-primary mx-auto mb-6 flex items-center justify-center">
        <Check className="h-8 w-8 text-primary-foreground" />
      </div>
      <h1 className="font-display text-5xl mb-3">{form.settings?.thankYouMessage || "Obrigado!"}</h1>
      <p className="text-muted-foreground">Sua resposta foi registrada com sucesso.</p>
    </motion.div>
  </div>
);

export default FormPublic;
