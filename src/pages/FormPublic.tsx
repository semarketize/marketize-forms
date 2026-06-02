import { useEffect, useState, useRef, useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ArrowRight, ArrowDown, Check, Star, AlertCircle } from "lucide-react";
import { FormField, computeScore, nextFieldIndex, normalizeTheme, Theme, RADIUS_MAP, NON_INPUT_FIELDS, HEADING_SCALE_MAP, SUBHEADING_SCALE_MAP, BODY_SCALE_MAP, DENSITY_PAD_MAP, DENSITY_GAP_MAP, MAX_WIDTH_MAP, ALIGN_TEXT_MAP, ALIGN_JUSTIFY_MAP, Align } from "@/lib/forms";
import { FONTS } from "@/lib/themePresets";
import { isValidCPF, isValidCNPJ, isValidCEP, isValidBirth } from "@/lib/masks";
import {
  PhoneField, CPFField, CNPJField, CEPField, BirthDateField, CurrencyField,
} from "@/components/form-fields/MaskedFields";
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
  const [restored, setRestored] = useState(false);

  // Session id (sessionStorage) — usado para vincular view → progresso → submission
  const sessionId = useMemo(() => {
    if (typeof window === "undefined") return crypto.randomUUID();
    const k = slug ? `mkz:sid:${slug}` : "mkz:sid";
    try {
      let v = sessionStorage.getItem(k);
      if (!v) { v = crypto.randomUUID(); sessionStorage.setItem(k, v); }
      return v;
    } catch { return crypto.randomUUID(); }
  }, [slug]);

  // UTM params capturados da URL
  const utmParams = useMemo(() => {
    const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
    const out: Record<string, string> = {};
    keys.forEach((k) => { const v = searchParams.get(k); if (v) out[k] = v.slice(0, 120); });
    return out;
  }, [searchParams]);

  const startedAtRef = useRef<string>(new Date().toISOString());

  const previewTheme = useMemo(() => {
    const raw = searchParams.get("t");
    if (!raw) return null;
    try { return normalizeTheme(JSON.parse(raw)); } catch { return null; }
  }, [searchParams]);
  const isPreview = searchParams.get("preview") === "1";

  const storageKey = form?.id ? `mkz:form:${form.id}` : null;
  const savePartialEnabled = form?.settings?.savePartial !== false;

  // Restore from localStorage after form loads
  useEffect(() => {
    if (!storageKey || restored || isPreview || !savePartialEnabled) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const data = JSON.parse(raw);
        if (data && typeof data === "object") {
          if (data.answers && typeof data.answers === "object") setAnswers(data.answers);
          if (typeof data.idx === "number" && data.idx > 0) setIdx(data.idx);
        }
      }
    } catch { /* ignore */ }
    setRestored(true);
  }, [storageKey, restored, isPreview, savePartialEnabled]);

  // Persist progress
  useEffect(() => {
    if (!storageKey || !restored || isPreview || !savePartialEnabled) return;
    if (idx === 0 && Object.keys(answers).length === 0) return;
    try { localStorage.setItem(storageKey, JSON.stringify({ idx, answers, ts: Date.now() })); } catch { /* ignore */ }
  }, [storageKey, idx, answers, restored, isPreview, savePartialEnabled]);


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

  // 📊 Analytics: registra a visualização inicial (apenas no público real, não no preview)
  useEffect(() => {
    if (!slug || !form || isPreview) return;
    supabase.rpc("track_form_view", {
      _slug: slug,
      _session_id: sessionId,
      _utm: utmParams,
      _referrer: typeof document !== "undefined" ? document.referrer.slice(0, 500) : null,
      _user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 300) : null,
    }).then(() => {}, () => {});
  }, [slug, form, isPreview, sessionId, utmParams]);

  // 📊 Analytics: registra o progresso (último campo visto) — debounced via efeito simples
  useEffect(() => {
    if (!slug || !form || isPreview || fields.length === 0) return;
    supabase.rpc("track_form_progress", {
      _slug: slug, _session_id: sessionId, _field_idx: idx,
    }).then(() => {}, () => {});
  }, [slug, form, isPreview, idx, fields.length, sessionId]);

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

  // Keep restored/localStorage progress from pointing to a field that no longer exists.
  useEffect(() => {
    if (fields.length === 0) return;
    if (idx < 0 || idx >= fields.length) {
      setIdx(Math.max(0, Math.min(idx, fields.length - 1)));
    }
  }, [fields.length, idx]);

  // ----- Closed-form checks (expiration / response limit) -----
  const closedReason: "expired" | "limit" | null = useMemo(() => {
    if (!form || isPreview) return null;
    const exp = form.settings?.expiresAt;
    if (exp) {
      const d = new Date(exp);
      if (!Number.isNaN(d.getTime()) && d.getTime() < Date.now()) return "expired";
    }
    const limit = form.settings?.responseLimit;
    if (limit && Number(limit) > 0 && (form.submissions_count ?? 0) >= Number(limit)) return "limit";
    return null;
  }, [form, isPreview]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!form) return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center"><AlertCircle className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
        <h1 className="font-display text-2xl mb-2">Formulário não encontrado</h1>
        <p className="text-muted-foreground">Verifique o link ou peça um novo ao remetente.</p>
      </div>
    </div>
  );

  if (closedReason) return <ClosedForm reason={closedReason} form={form} />;
  if (done) return <ThankYou form={form} score={computeScore(fields, answers)} />;
  if (fields.length === 0) return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <p className="text-muted-foreground">Este formulário ainda não tem campos.</p>
    </div>
  );

  const safeIdx = Math.max(0, Math.min(idx, fields.length - 1));
  const current = fields[safeIdx];
  if (!current) return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center max-w-md">
        <AlertCircle className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
        <p className="text-muted-foreground">Não foi possível carregar esta etapa do formulário.</p>
      </div>
    </div>
  );
  const isLast = safeIdx >= fields.length - 1;
  const progress = ((safeIdx + 1) / fields.length) * 100;

  const setAnswer = (val: any) => {
    setAnswers((a) => ({ ...a, [current.id]: val }));
    setError(null);
  };

  const validate = (overrideValue?: any): boolean => {
    if (NON_INPUT_FIELDS.includes(current.type)) return true;
    const a = overrideValue !== undefined ? overrideValue : answers[current.id];
    const v = (current.validation as any) || {};
    const customMsg: string | undefined = v.errorMessage;
    const isEmpty = a == null || a === "" || (Array.isArray(a) && a.length === 0);
    if (!current.required && isEmpty) return true;
    if (current.required && isEmpty) {
      setError(customMsg || "Esta resposta é obrigatória");
      return false;
    }
    if (current.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(a))) {
      setError(customMsg || "Email inválido"); return false;
    }
    if (current.type === "cpf" && !isValidCPF(String(a))) {
      setError(customMsg || "CPF inválido"); return false;
    }
    if (current.type === "cnpj" && !isValidCNPJ(String(a))) {
      setError(customMsg || "CNPJ inválido"); return false;
    }
    if (current.type === "cep" && !isValidCEP(String(a))) {
      setError(customMsg || "CEP inválido"); return false;
    }
    if (current.type === "birth_date" && !isValidBirth(String(a))) {
      setError(customMsg || "Data inválida"); return false;
    }
    if (current.type === "phone") {
      const digits = String(a).replace(/\D/g, "");
      if (digits.length < 8) { setError(customMsg || "Telefone inválido"); return false; }
    }
    // Min/max length for text-ish fields
    if (["short_text", "long_text", "email"].includes(current.type) && typeof a === "string") {
      if (v.minLength != null && a.length < Number(v.minLength)) {
        setError(customMsg || `Mínimo de ${v.minLength} caracteres`); return false;
      }
      if (v.maxLength != null && a.length > Number(v.maxLength)) {
        setError(customMsg || `Máximo de ${v.maxLength} caracteres`); return false;
      }
    }
    // Min/max value for number-ish fields
    if (["number", "currency"].includes(current.type) && a !== "" && a != null) {
      const n = Number(a);
      if (!Number.isNaN(n)) {
        if (v.min != null && n < Number(v.min)) { setError(customMsg || `Valor mínimo: ${v.min}`); return false; }
        if (v.max != null && n > Number(v.max)) { setError(customMsg || `Valor máximo: ${v.max}`); return false; }
      }
    }
    // Custom regex (text fields)
    if (["short_text", "long_text", "email"].includes(current.type) && v.regex && typeof a === "string") {
      try {
        const re = new RegExp(v.regex);
        if (!re.test(a)) { setError(customMsg || "Formato inválido"); return false; }
      } catch { /* invalid regex — ignore */ }
    }
    return true;
  };


  const next = async (overrideValue?: any) => {
    if (!validate(overrideValue)) return;
    if (current.type === "thank_you" || isLast) {
      await submit();
      return;
    }
    // Use override for branching logic so stale state doesn't break "jump_to" rules
    const effectiveAnswers =
      overrideValue !== undefined ? { ...answers, [current.id]: overrideValue } : answers;
    const n = nextFieldIndex(fields, safeIdx, effectiveAnswers);
    if (n >= fields.length) await submit();
    else setIdx(n);
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      // Extract contact data (apenas para preenchimento do lead — owner é derivado no servidor)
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

      // 🔒 SEGURANÇA [VULN-1/VULN-2/VULN-4/VULN-5]: chamada única atômica via RPC
      // O servidor valida o form publicado, deriva owner_id, limita tamanho e
      // grava submission/answers/lead juntos. Anon não tem mais INSERT direto.
      const { data: subId, error: subErr } = await supabase.rpc("submit_public_form", {
        _form_id: form.id,
        _answers: answers,
        _name: name || null,
        _email: email || null,
        _phone: phone || null,
        _user_agent: navigator.userAgent.slice(0, 200),
        _session_id: sessionId,
        _utm: utmParams,
        _started_at: startedAtRef.current,
      });
      if (subErr) throw subErr;

      // Fire-and-forget webhook dispatch — passa APENAS submission_id;
      // a função re-busca todos os dados do banco (não confia no cliente).
      // 🔒 Anti-padrão A6: registramos o erro (sem expor ao usuário) em vez de engolir.
      try {
        await supabase.functions.invoke("dispatch-webhook", {
          body: { submission_id: subId },
        });
      } catch (err) {
        console.warn("[dispatch-webhook] failed", err);
      }

      // 🔒 SEGURANÇA [VULN-11]: bloqueia javascript: / data: / vbscript: URLs
      // (CWE-601 Open Redirect → CWE-79 XSS). Aceita apenas https://.
      const redir = form.settings?.redirectUrl;
      // Clear partial state on successful submit
      if (storageKey) { try { localStorage.removeItem(storageKey); } catch { /* ignore */ } }
      if (typeof redir === "string" && /^https:\/\//i.test(redir)) {
        window.location.href = redir;
        return;
      }
      setDone(true);
    } catch (e: any) {
      const msg = String(e?.message || "");
      if (/form_expired/.test(msg)) setError("Este formulário expirou e não aceita mais respostas.");
      else if (/form_limit_reached/.test(msg)) setError("Este formulário atingiu o limite de respostas.");
      else if (/rate_limit_exceeded/.test(msg)) setError("Muitas tentativas. Aguarde alguns segundos e tente novamente.");
      else setError(msg || "Erro ao enviar");
    } finally {
      setSubmitting(false);
    }
  };

  const back = () => { if (safeIdx > 0) setIdx(safeIdx - 1); setError(null); };

  // Build background style
  const bg = theme.background;
  const fieldImage = (current as any).validation?.image;
  const useFieldBg = fieldImage?.layout === "background" && fieldImage?.url;
  const bgStyle: React.CSSProperties = useFieldBg
    ? { backgroundImage: `url(${fieldImage.url})`, backgroundSize: "cover", backgroundPosition: "center" }
    : bg.type === "gradient" && bg.gradient
    ? { background: `linear-gradient(${bg.gradient.angle}deg, hsl(${bg.gradient.from}), hsl(${bg.gradient.to}))` }
    : bg.type === "image" && bg.image
    ? { backgroundImage: `url(${bg.image.url})`, backgroundSize: "cover", backgroundPosition: "center" }
    : { background: `hsl(${bg.color || "0 0% 100%"})` };

  const overlayPct = useFieldBg ? 35 : (bg.type === "image" ? bg.image?.overlay ?? 0 : 0);
  const blurPx = bg.type === "image" && !useFieldBg ? bg.image?.blur ?? 0 : 0;

  const fontSize = { sm: "14px", md: "16px", lg: "18px", xl: "20px" }[theme.text.size];
  const radius = RADIUS_MAP[theme.button.radius];

  // 🆕 Resolve escalas considerando overrides mobile (via matchMedia simples)
  const isSmall = typeof window !== "undefined" && window.matchMedia?.("(max-width: 639px)").matches;
  const tg = theme.typography || { headingScale: "md", bodyScale: "md", align: "left" };
  const sp = theme.spacing || { density: "comfortable", maxWidth: "md" };
  const mob = theme.mobile || {};
  const headingScale = (isSmall && mob.headingScale) || tg.headingScale;
  const bodyScale = (isSmall && mob.bodyScale) || tg.bodyScale;
  const density = (isSmall && mob.density) || sp.density;
  const themeAlign: Align = ((isSmall && mob.align) || tg.align) as Align;
  const vAlign = theme.verticalAlign || "center";

  const buttonClass = cn(
    "min-h-11 h-12 px-6 text-base font-medium inline-flex items-center justify-center gap-2 transition-all hover:opacity-90 w-full sm:w-auto",
    theme.button.style === "outline" && "border-2 bg-transparent",
    theme.button.style === "soft" && "border-0",
  );
  const buttonStyle: React.CSSProperties =
    theme.button.style === "solid"
      ? { background: `hsl(${theme.primary})`, color: "white", borderRadius: radius }
      : theme.button.style === "outline"
      ? { borderColor: `hsl(${theme.primary})`, color: `hsl(${theme.primary})`, borderRadius: radius }
      : { background: `hsl(${theme.primary} / 0.15)`, color: `hsl(${theme.primary})`, borderRadius: radius };

  const sideImage = fieldImage?.url && (fieldImage.layout === "left" || fieldImage.layout === "right");
  const topImage = fieldImage?.url && fieldImage.layout === "top";

  return (
    <div
      className={cn("min-h-screen flex flex-col relative", embed && "min-h-full")}
      style={{
        ...bgStyle,
        color: `hsl(${theme.text.color})`,
        fontFamily: `"${theme.font.body}", system-ui, sans-serif`,
        fontSize,
      }}
    >
      <Helmet>
        <title>{form.title ? `${form.title} — Marketize Forms` : "Formulário — Marketize Forms"}</title>
        <meta name="description" content={form.description || `Responda ao formulário ${form.title || ""}.`} />
        <meta property="og:title" content={form.title || "Formulário"} />
        <meta property="og:description" content={form.description || "Responda este formulário."} />
        {!embed && <meta name="robots" content="noindex" />}
      </Helmet>
      {/* Visually hidden h1 garante hierarquia de heading correta em todas as variações de campo */}
      <h1 className="sr-only">{form.title || "Formulário"}</h1>
      {/* Background blur layer */}
      {blurPx > 0 && (
        <div className="absolute inset-0 pointer-events-none" style={{ backdropFilter: `blur(${blurPx}px)`, WebkitBackdropFilter: `blur(${blurPx}px)` }} />
      )}
      {/* Overlay */}
      {overlayPct > 0 && (
        <div className="absolute inset-0 pointer-events-none" style={{ background: `rgba(0,0,0,${overlayPct / 100})` }} />
      )}

      {/* Logo */}
      {theme.logo?.url && (
        <div
          className={cn(
            "absolute top-6 z-10",
            theme.logo.position === "top-left" && "left-6",
            theme.logo.position === "top-center" && "left-1/2 -translate-x-1/2",
            theme.logo.position === "top-right" && "right-6",
          )}
        >
          <img src={theme.logo.url} alt={form.title ? `Logo — ${form.title}` : "Logo da marca"} style={{ height: theme.logo.size }} />
        </div>
      )}

      {form.settings?.showProgress !== false && (
        <div className="relative z-10">
          <div className="h-1 bg-black/10">
            <motion.div className="h-full" style={{ background: `hsl(${theme.primary})` }} initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }} />
          </div>
          {!["welcome", "thank_you"].includes(current.type) && (
            <p className="text-[11px] opacity-60 px-4 pt-1.5 text-right">
              {isLast ? "Última pergunta ✨" : progress >= 67 ? "Quase lá!" : progress >= 34 ? "Você está indo bem" : "Vamos começar 🚀"}
            </p>
          )}
        </div>
      )}

      <div className={cn(
        "flex-1 flex relative z-10",
        DENSITY_PAD_MAP[density],
        vAlign === "center" ? "items-center" : "items-start",
        "justify-center",
        theme.logo && "pt-16 sm:pt-20",
      )}>
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            {...getAnimationProps(form.settings?.animation || "slide")}
            className={cn(
              "w-full",
              sideImage ? "max-w-5xl grid md:grid-cols-2 gap-6 md:gap-10 items-center" : MAX_WIDTH_MAP[sp.maxWidth],
              fieldImage?.layout === "left" && "md:[&>*:first-child]:order-last",
            )}
          >
            {sideImage && fieldImage.layout === "left" && (
              <img src={fieldImage.url} alt="" className="rounded-2xl w-full max-h-56 md:max-h-none md:h-80 object-cover" />
            )}
            <div className="min-w-0">
              {topImage && <img src={fieldImage.url} alt="" className="rounded-2xl w-full max-h-48 sm:max-h-56 object-cover mb-4 sm:mb-6" />}
              <FieldRenderer
                field={{ ...current, __formId: form.id } as any}
                value={answers[current.id]}
                onChange={setAnswer}
                onSubmit={next}
                index={safeIdx}
                total={fields.length}
                headingFont={theme.font.heading}
                primary={theme.primary}
                themeAlign={themeAlign}
                headingScale={headingScale}
                bodyScale={bodyScale}
                density={density}
              />
              {error && <p className="text-sm mt-3 flex items-center gap-1.5" style={{ color: "#ef4444" }}><AlertCircle className="h-4 w-4" />{error}</p>}
              {(() => {
                const align = (current as any).validation?.align ?? themeAlign;
                const justify = ALIGN_JUSTIFY_MAP[align as Align] || "justify-start";
                const startLabel = form.settings?.startLabel || "Começar";
                const nextLabel = form.settings?.nextLabel || "OK";
                const submitLabel = form.settings?.submitLabel || "Enviar";
                const buttonLabel = current.type === "welcome" ? startLabel : isLast ? submitLabel : nextLabel;
                return (
                  <div className={cn("mt-8 flex flex-col sm:flex-row sm:items-center gap-3", justify)}>
                    <button onClick={() => next()} disabled={submitting} className={buttonClass} style={buttonStyle} aria-label={submitting ? "Enviando" : buttonLabel}>
                      {submitting ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /><span className="sr-only">Enviando</span></> : (
                        <>{buttonLabel}<ArrowRight className="h-4 w-4" aria-hidden="true" /></>
                      )}
                    </button>
                    {current.type !== "welcome" && (
                      <span className="text-xs opacity-60 hidden sm:inline">pressione <kbd className="px-1.5 py-0.5 rounded border border-current/20 text-[10px]">Enter ↵</kbd></span>
                    )}
                  </div>
                );
              })()}
            </div>


            {sideImage && fieldImage.layout === "right" && (
              <img src={fieldImage.url} alt="" className="rounded-2xl w-full max-h-56 md:max-h-none md:h-80 object-cover" />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {!embed && !theme.branding.hideMarketize && (
        <footer className="py-4 text-center relative z-10">
          <p className="text-xs opacity-60">Feito com <span className="font-medium">Marketize Forms</span></p>
        </footer>
      )}
      {safeIdx > 0 && !isPreview && (
        <div className="fixed bottom-6 right-6 flex flex-col gap-1 z-20">
          <Button variant="secondary" size="icon" onClick={back} className="h-9 w-9 rounded-full" aria-label="Voltar para a pergunta anterior"><ArrowDown className="h-4 w-4 rotate-180" aria-hidden="true" /></Button>
        </div>
      )}
    </div>
  );
};

const FieldRenderer = ({ field, value, onChange, onSubmit, index, total, headingFont, primary, themeAlign, headingScale, bodyScale, density }: any) => {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  useEffect(() => { inputRef.current?.focus(); }, [field.id]);

  const headingStyle: React.CSSProperties = {
    fontFamily: `"${headingFont}", system-ui, sans-serif`,
  };

  const align: "left" | "center" | "right" =
    field.validation?.align ?? themeAlign ?? (NON_INPUT_FIELDS.includes(field.type) ? "center" : "left");
  const alignClass = ALIGN_TEXT_MAP[align as Align];

  const hScale = headingScale || "md";
  const bScale = bodyScale || "md";
  const headingCls = HEADING_SCALE_MAP[hScale as keyof typeof HEADING_SCALE_MAP];
  const subHeadingCls = SUBHEADING_SCALE_MAP[hScale as keyof typeof SUBHEADING_SCALE_MAP];
  const bodyCls = BODY_SCALE_MAP[bScale as keyof typeof BODY_SCALE_MAP];
  const gapCls = DENSITY_GAP_MAP[(density || "comfortable") as keyof typeof DENSITY_GAP_MAP];

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && field.type !== "long_text") {
      e.preventDefault(); onSubmit();
    }
  };

  if (field.type === "welcome") {
    return (
      <div className={alignClass}>
        <h1 className={cn(headingCls, "mb-3 sm:mb-4 leading-[1.15] font-semibold break-words hyphens-auto")} style={headingStyle}>{field.label}</h1>
        {field.description && <p className={cn(bodyCls, "opacity-70")}>{field.description}</p>}
      </div>
    );
  }
  if (field.type === "section") {
    return (
      <div className={cn("border-y border-current/10 py-8 sm:py-12", alignClass)}>
        <p className="text-xs uppercase tracking-widest opacity-60 mb-2">Seção</p>
        <h2 className={cn(subHeadingCls, "font-semibold break-words")} style={headingStyle}>{field.label}</h2>
      </div>
    );
  }
  if (field.type === "thank_you") {
    return (
      <div className={alignClass}>
        <Check className={cn("h-10 w-10 sm:h-12 sm:w-12 mb-4", align === "center" && "mx-auto", align === "right" && "ml-auto")} style={{ color: `hsl(${primary})` }} />
        <h1 className={cn(headingCls, "mb-3 font-semibold break-words")} style={headingStyle}>{field.label}</h1>
        {field.description && <p className={cn(bodyCls, "opacity-70")}>{field.description}</p>}
      </div>
    );
  }
  if (field.type === "transition") {
    return <TransitionBlock field={field} headingStyle={headingStyle} primary={primary} onSubmit={onSubmit} alignClass={alignClass} align={align} />;
  }
  if (field.type === "image_block") {
    const v = field.validation || {};
    const sizeClass = v.layout === "small" ? "max-w-sm" : v.layout === "medium" ? "max-w-lg" : "max-w-full";
    return (
      <div className={alignClass}>
        {field.label && <h2 className={cn(subHeadingCls, "mb-4 font-semibold break-words")} style={headingStyle}>{field.label}</h2>}
        {v.url ? (
          <img src={v.url} alt={v.alt || ""} className={cn("rounded-2xl w-full h-auto object-cover mx-auto", sizeClass)} loading="lazy" />
        ) : <div className="rounded-2xl border-2 border-dashed border-current/20 p-12 text-sm opacity-60">Imagem não definida</div>}
        {field.description && <p className={cn(bodyCls, "opacity-70 mt-4")}>{field.description}</p>}
      </div>
    );
  }
  if (field.type === "video_block") {
    return <VideoBlock field={field} headingStyle={headingStyle} alignClass={alignClass} />;
  }

  const Header = (
    <div className={cn(gapCls, alignClass)}>
      <p className="text-xs sm:text-sm opacity-60 mb-2">Pergunta {index + 1}{total ? ` de ${total}` : ""} {field.required && <span style={{ color: "#ef4444" }}>*</span>}</p>
      <h2 className={cn(subHeadingCls, "leading-tight mb-2 font-semibold break-words hyphens-auto")} style={headingStyle}>{field.label}</h2>
      {field.description && <p className={cn(bodyCls, "opacity-70")}>{field.description}</p>}
    </div>
  );



  switch (field.type) {
    case "short_text":
    case "email":
    case "number":
      return (
        <div>{Header}
          <Input ref={inputRef as any} type={field.type === "number" ? "number" : field.type === "email" ? "email" : "text"}
            placeholder={field.placeholder || "Digite sua resposta"} value={value || ""} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey}
            className="text-lg sm:text-2xl h-12 sm:h-14 border-0 border-b-2 border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary" />
        </div>
      );
    case "phone":
      return (
        <div>{Header}
          <PhoneField
            value={value || ""}
            defaultCountry={field.validation?.country || "BR"}
            onChange={onChange}
            onSubmit={onSubmit}
            autoFocus
          />
        </div>
      );
    case "cpf":
      return <div>{Header}<CPFField value={value || ""} onChange={onChange} onSubmit={onSubmit} placeholder={field.placeholder} /></div>;
    case "cnpj":
      return <div>{Header}<CNPJField value={value || ""} onChange={onChange} onSubmit={onSubmit} placeholder={field.placeholder} /></div>;
    case "cep":
      return <div>{Header}<CEPField value={value || ""} onChange={onChange} onSubmit={onSubmit} placeholder={field.placeholder} /></div>;
    case "birth_date":
      return <div>{Header}<BirthDateField value={value || ""} onChange={onChange} onSubmit={onSubmit} placeholder={field.placeholder} /></div>;
    case "currency":
      return <div>{Header}<CurrencyField value={value || ""} currency={field.validation?.currency || "BRL"} onChange={onChange} onSubmit={onSubmit} /></div>;
    case "long_text":
      return (
        <div>{Header}
          <Textarea ref={inputRef as any} placeholder={field.placeholder || "Digite sua resposta"} value={value || ""} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey}
            className="text-base sm:text-lg min-h-[120px] border-2 border-border rounded-xl focus-visible:ring-0 focus-visible:border-primary" />
        </div>
      );
    case "multiple_choice":
    case "dropdown":
    case "age_range":
    case "state_br":
    case "region_br":
    case "revenue_range":
    case "seniority":
    case "company_size":
      return (
        <div>{Header}
          <div className="space-y-2">
            {field.options.map((opt: any, i: number) => (
              <button key={opt.id} onClick={() => { onChange(opt.value); setTimeout(() => onSubmit(opt.value), 200); }}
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
              <button key={o.v} onClick={() => { onChange(o.v); setTimeout(() => onSubmit(o.v), 200); }}
                className={cn("p-4 sm:p-6 rounded-xl border-2 text-base sm:text-lg font-medium transition-all",
                  value === o.v ? "border-primary bg-primary-soft" : "border-border hover:border-primary/50")}>{o.l}</button>
            ))}
          </div>
        </div>
      );
    case "rating": {
      const max = field.validation?.max || 5;
      return (
        <div>{Header}
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {Array.from({ length: max }).map((_, i) => (
              <button key={i} onClick={() => onChange(i + 1)} className="p-1 transition-transform hover:scale-110" aria-label={`${i + 1} de ${max} estrelas`}>
                <Star className={cn("h-8 w-8 sm:h-12 sm:w-12 transition-colors", (value || 0) > i ? "fill-primary text-primary" : "text-muted-foreground/30")} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      );
    }
    case "nps":
      return (
        <div>{Header}
          <div className="grid grid-cols-11 gap-1 sm:gap-1.5">
            {Array.from({ length: 11 }).map((_, i) => (
              <button key={i} onClick={() => { onChange(i); setTimeout(() => onSubmit(i), 200); }}
                className={cn("aspect-square rounded-md sm:rounded-lg border-2 text-xs sm:text-base font-medium transition-all",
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
                <button key={v} onClick={() => { onChange(v); setTimeout(() => onSubmit(v), 200); }}
                  className={cn("h-10 w-10 sm:h-12 sm:w-12 rounded-lg border-2 text-sm sm:text-base font-medium",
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
            className="text-base sm:text-xl h-12 sm:h-14 max-w-xs" />
        </div>
      );
    case "file_upload":
      return (
        <div>{Header}
          <FileUpload value={value} onChange={onChange} formId={(field as any).__formId} />
        </div>
      );
    default:
      return <div>{Header}<Input value={value || ""} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey} /></div>;
  }
};

const ALLOWED_UPLOAD_TYPES = new Set([
  "image/png","image/jpeg","image/gif","image/webp","image/svg+xml",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain","text/csv",
]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const sanitizeFilename = (name: string) =>
  name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_").slice(-80) || "file";

const FileUpload = ({ value, onChange, formId }: { value: any; onChange: (v: any) => void; formId?: string }) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handle = async (file: File) => {
    setError(null);
    if (!formId) { setError("Formulário inválido"); return; }
    if (file.size > MAX_UPLOAD_BYTES) { setError("Arquivo excede 10 MB"); return; }
    if (file.type && !ALLOWED_UPLOAD_TYPES.has(file.type)) { setError("Tipo de arquivo não permitido"); return; }
    setUploading(true);
    const safe = sanitizeFilename(file.name);
    const path = `${formId}/${crypto.randomUUID()}-${safe}`;
    const { error: upErr } = await supabase.storage.from("form-uploads").upload(path, file, {
      contentType: file.type || undefined,
      upsert: false,
    });
    setUploading(false);
    if (upErr) { setError("Falha no envio"); return; }
    onChange({ path, name: file.name, size: file.size });
  };
  return (
    <div>
      <label className="block border-2 border-dashed border-border rounded-xl p-8 text-center cursor-pointer hover:border-primary transition-colors">
        <input type="file" className="hidden" onChange={(e) => e.target.files?.[0] && handle(e.target.files[0])} />
        {uploading ? <Loader2 className="h-6 w-6 animate-spin mx-auto" /> :
          value ? <p className="text-sm">{value.name} ✓</p> : <p className="text-muted-foreground">Clique para selecionar um arquivo (máx 10 MB)</p>}
      </label>
      {error && <p className="text-xs mt-2" style={{ color: "#ef4444" }}>{error}</p>}
    </div>
  );
};

const ThankYou = ({ form, score }: { form: any; score?: number }) => {
  const theme = normalizeTheme(form?.theme);
  const showScore = !!form?.settings?.showScoreToRespondent && typeof score === "number";
  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ fontFamily: `"${theme.font.body}", system-ui, sans-serif` }}>
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }} className="text-center max-w-lg">
        <div className="h-16 w-16 rounded-full mx-auto mb-6 flex items-center justify-center" style={{ background: `hsl(${theme.primary})` }}>
          <Check className="h-8 w-8 text-white" />
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl mb-3 font-semibold break-words" style={{ fontFamily: `"${theme.font.heading}", system-ui, sans-serif` }}>
          {form.settings?.thankYouMessage || "Obrigado!"}
        </h1>
        <p className="opacity-70">Sua resposta foi registrada com sucesso.</p>
        {showScore && (
          <div className="mt-8 inline-flex flex-col items-center gap-1 px-6 py-4 rounded-2xl border-2" style={{ borderColor: `hsl(${theme.primary} / 0.3)`, background: `hsl(${theme.primary} / 0.08)` }}>
            <span className="text-xs uppercase tracking-wider opacity-70">Sua pontuação</span>
            <span className="text-4xl font-bold" style={{ color: `hsl(${theme.primary})` }}>{score}</span>
          </div>
        )}
      </motion.div>
    </div>
  );
};

const ClosedForm = ({ reason, form }: { reason: "expired" | "limit"; form: any }) => {
  const theme = normalizeTheme(form?.theme);
  const title = reason === "expired" ? "Este formulário expirou" : "Limite de respostas atingido";
  const desc = reason === "expired"
    ? "O período para envio de respostas foi encerrado."
    : "Este formulário não está mais aceitando novas respostas.";
  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ fontFamily: `"${theme.font.body}", system-ui, sans-serif` }}>
      <div className="text-center max-w-md">
        <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h1 className="font-display text-3xl mb-2">{title}</h1>
        <p className="text-muted-foreground">{desc}</p>
      </div>
    </div>
  );
};

// ---------- Animation helpers ----------
function getAnimationProps(kind: string) {
  const transition = { duration: 0.35, ease: [0.4, 0, 0.2, 1] as const };
  switch (kind) {
    case "fade":
      return { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition };
    case "scale":
      return { initial: { opacity: 0, scale: 0.96 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.98 }, transition };
    case "none":
      return { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 1 }, transition: { duration: 0 } };
    case "slide":
    default:
      return { initial: { opacity: 0, y: 30 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -20 }, transition };
  }
}

// ---------- Content blocks ----------
const TransitionBlock = ({ field, headingStyle, primary, onSubmit, alignClass }: any) => {
  const v = field.validation || {};
  useEffect(() => {
    if (!v.autoAdvance) return;
    const t = setTimeout(() => onSubmit(), Math.max(1, Number(v.duration) || 3) * 1000);
    return () => clearTimeout(t);
  }, [field.id]);
  return (
    <div className={alignClass}>
      <div className="inline-flex h-14 w-14 rounded-full items-center justify-center mb-6" style={{ background: `hsl(${primary} / 0.15)` }}>
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: `hsl(${primary})` }} />
      </div>
      <h2 className="text-2xl sm:text-3xl md:text-5xl mb-3 leading-tight font-semibold break-words" style={headingStyle}>{field.label}</h2>
      {field.description && <p className="text-lg opacity-70">{field.description}</p>}
    </div>
  );
};

function parseVideoUrl(url: string): { kind: "youtube" | "vimeo" | "mp4" | "unknown"; embed?: string } {
  if (!url) return { kind: "unknown" };
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\//, "");
      if (id) return { kind: "youtube", embed: `https://www.youtube.com/embed/${id}` };
    }
    if (host.endsWith("youtube.com")) {
      const id = u.searchParams.get("v") || u.pathname.split("/embed/")[1];
      if (id) return { kind: "youtube", embed: `https://www.youtube.com/embed/${id}` };
    }
    if (host.endsWith("vimeo.com")) {
      const id = u.pathname.split("/").filter(Boolean).pop();
      if (id && /^\d+$/.test(id)) return { kind: "vimeo", embed: `https://player.vimeo.com/video/${id}` };
    }
    if (/\.(mp4|webm|ogg)$/i.test(u.pathname)) return { kind: "mp4" };
  } catch { /* ignore */ }
  return { kind: "unknown" };
}

const VideoBlock = ({ field, headingStyle, alignClass }: any) => {
  const v = field.validation || {};
  const parsed = useMemo(() => parseVideoUrl(v.url || ""), [v.url]);
  const autoplay = !!v.autoplay;
  return (
    <div className={alignClass}>
      {field.label && <h2 className="text-2xl sm:text-3xl md:text-4xl mb-4 leading-tight font-semibold break-words" style={headingStyle}>{field.label}</h2>}
      {field.description && <p className="opacity-70 mb-4">{field.description}</p>}
      <div className="aspect-video rounded-2xl overflow-hidden bg-black/80 max-w-3xl mx-auto">
        {parsed.kind === "youtube" || parsed.kind === "vimeo" ? (
          <iframe
            src={`${parsed.embed}${parsed.embed?.includes("?") ? "&" : "?"}${autoplay ? "autoplay=1&muted=1" : ""}`}
            className="w-full h-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen title={field.label || "Vídeo"}
          />
        ) : parsed.kind === "mp4" ? (
          <video src={v.url} className="w-full h-full" controls autoPlay={autoplay} muted={autoplay} playsInline />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white/70 text-sm">URL de vídeo inválida</div>
        )}
      </div>
    </div>
  );
};

export default FormPublic;
