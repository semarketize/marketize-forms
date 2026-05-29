import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ArrowLeft, Mail, Phone, Calendar, Plus, X,
  Type, AlignLeft, Hash, CircleDot, CheckSquare, ChevronDown, ToggleLeft,
  Star, Gauge, BarChart3, IdCard, Building2, MapPin, Cake, DollarSign,
  Users, Map as MapIcon, Compass, TrendingUp, Briefcase, Building,
  Upload, MessageSquare,
} from "lucide-react";
import { STAGES, scoreColor, scoreLabel, type FieldType, type FieldOption } from "@/lib/forms";
import { PRESET_OPTIONS_BY_TYPE } from "@/lib/presetOptions";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const FIELD_ICONS: Partial<Record<FieldType, any>> = {
  short_text: Type, long_text: AlignLeft, email: Mail, phone: Phone, number: Hash,
  multiple_choice: CircleDot, checkboxes: CheckSquare, dropdown: ChevronDown, yes_no: ToggleLeft,
  date: Calendar, file_upload: Upload, rating: Star, nps: Gauge, scale: BarChart3,
  currency: DollarSign, cpf: IdCard, cnpj: Building2, cep: MapPin, birth_date: Cake,
  age_range: Users, state_br: MapIcon, region_br: Compass, revenue_range: TrendingUp,
  seniority: Briefcase, company_size: Building,
};

const LeadDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [lead, setLead] = useState<any>(null);
  const [answers, setAnswers] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [notes, setNotes] = useState("");

  const load = async () => {
    if (!user || !id) return;
    // 🔒 Defesa em profundidade — RLS já bloqueia, mas filtramos por owner_id
    // explicitamente para impedir IDOR mesmo se uma policy for relaxada no futuro.
    const { data: l } = await supabase
      .from("leads").select("*").eq("id", id).eq("owner_id", user.id).maybeSingle();
    if (!l) return;
    setLead(l); setNotes(l.notes || "");
    const [{ data: a }, { data: act }] = await Promise.all([
      l.submission_id ? supabase.from("submission_answers").select("*, form_fields(label, type, options, position)").eq("submission_id", l.submission_id) : Promise.resolve({ data: [] }),
      supabase.from("lead_activities").select("*").eq("lead_id", id).order("created_at", { ascending: false }),
    ]);
    setAnswers(a || []); setActivities(act || []);
  };
  useEffect(() => { if (user && id) load(); }, [id, user]);

  const updateLead = async (patch: any) => {
    if (!user) return;
    setLead({ ...lead, ...patch });
    // 🔒 Defesa em profundidade no UPDATE
    await supabase.from("leads").update(patch).eq("id", id).eq("owner_id", user.id);
  };

  const setStage = async (stage: string) => {
    await updateLead({ stage });
    await supabase.from("lead_activities").insert({ lead_id: id, type: "stage_changed", content: `Movido para ${STAGES.find((s) => s.value === stage)?.label}` });
    load();
  };

  const addTag = async () => {
    const t = tagInput.trim();
    if (!t) return;
    const next = [...new Set([...(lead.tags || []), t])];
    await updateLead({ tags: next });
    setTagInput("");
  };
  const removeTag = async (t: string) => updateLead({ tags: (lead.tags || []).filter((x: string) => x !== t) });

  const saveNotes = async () => {
    await updateLead({ notes });
    toast.success("Notas salvas");
  };

  // Build a value→label map from the field's own options + preset options for the type.
  const resolveLabels = (field: any, val: any): string[] => {
    if (val == null || val === "") return [];
    const arr = Array.isArray(val) ? val : [val];
    const fieldOpts: FieldOption[] = Array.isArray(field?.options) ? field.options : [];
    const presetOpts: FieldOption[] = PRESET_OPTIONS_BY_TYPE[field?.type]?.() || [];
    const map = new Map<string, string>();
    [...presetOpts, ...fieldOpts].forEach((o) => map.set(String(o.value), o.label));
    return arr.map((v) => {
      if (v == null) return "—";
      if (typeof v === "object") return v.name || JSON.stringify(v);
      return map.get(String(v)) || String(v);
    });
  };

  const isChoiceType = (t?: FieldType) =>
    !!t && ["multiple_choice", "checkboxes", "dropdown", "yes_no",
            "age_range", "state_br", "region_br", "revenue_range",
            "seniority", "company_size", "rating", "nps", "scale"].includes(t);

  const renderAnswer = (a: any) => {
    const field = a.form_fields || {};
    const labels = resolveLabels(field, a.value);
    if (labels.length === 0) {
      return <span className="text-sm text-muted-foreground italic">Sem resposta</span>;
    }
    if (isChoiceType(field.type)) {
      return (
        <div className="flex flex-wrap gap-1.5">
          {labels.map((l, i) => (
            <Badge key={i} variant="secondary" className="rounded-md font-medium">
              {l}
            </Badge>
          ))}
        </div>
      );
    }
    if (field.type === "long_text") {
      return <p className="text-sm whitespace-pre-wrap leading-relaxed">{labels.join(", ")}</p>;
    }
    return <p className="text-sm font-medium text-foreground break-words">{labels.join(", ")}</p>;
  };

  if (!lead) return <AppLayout><div className="container py-12">Carregando...</div></AppLayout>;

  return (
    <AppLayout>
      <Helmet>
        <title>{lead.name || "Lead sem nome"} — Marketize Forms</title>
        <meta name="description" content={`Detalhes e histórico do lead ${lead.name || "sem nome"}.`} />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="container max-w-5xl py-8">
        <Button asChild variant="ghost" size="sm" className="mb-4"><Link to="/leads" aria-label="Voltar para a lista de leads"><ArrowLeft className="h-4 w-4 mr-1.5" aria-hidden="true" />Voltar</Link></Button>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Header + answers */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="p-6">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <h1 className="font-display text-3xl mb-1">{lead.name || "Sem nome"}</h1>
                  <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                    {lead.email && <a href={`mailto:${lead.email}`} className="flex items-center gap-1.5 hover:text-primary"><Mail className="h-3.5 w-3.5" />{lead.email}</a>}
                    {lead.phone && <a href={`tel:${lead.phone}`} className="flex items-center gap-1.5 hover:text-primary"><Phone className="h-3.5 w-3.5" />{lead.phone}</a>}
                    <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />{new Date(lead.created_at).toLocaleString("pt-BR")}</span>
                  </div>
                </div>
                <span className={cn("px-3 py-1.5 rounded-lg text-sm font-medium border", scoreColor(lead.score))}>
                  {lead.score} pts · {scoreLabel(lead.score)}
                </span>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-semibold text-base">Respostas do formulário</h2>
                {answers.length > 0 && (
                  <span className="text-xs text-muted-foreground">{answers.length} {answers.length === 1 ? "resposta" : "respostas"}</span>
                )}
              </div>
              {answers.length === 0 ? (
                <div className="text-center py-8">
                  <MessageSquare className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" aria-hidden="true" />
                  <p className="text-sm text-muted-foreground">Sem respostas registradas.</p>
                </div>
              ) : (
                <ul className="divide-y divide-border/60">
                  {[...answers]
                    .sort((a, b) => (a.form_fields?.position ?? 0) - (b.form_fields?.position ?? 0))
                    .map((a: any) => {
                      const Icon = FIELD_ICONS[a.form_fields?.type as FieldType] || MessageSquare;
                      return (
                        <li key={a.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                          <div className="flex-shrink-0 mt-0.5">
                            <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <p className="text-sm text-muted-foreground leading-snug">
                              {a.form_fields?.label || "Pergunta"}
                            </p>
                            {renderAnswer(a)}
                          </div>
                        </li>
                      );
                    })}
                </ul>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="font-semibold text-base mb-3">Anotações internas</h2>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Escreva notas sobre este lead..." className="min-h-[100px] mb-2" />
              <Button onClick={saveNotes} size="sm">Salvar notas</Button>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card className="p-5">
              <h2 className="font-semibold text-base mb-3">Estágio do funil</h2>
              <Select value={lead.stage} onValueChange={setStage}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAGES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      <div className="flex items-center gap-2"><span className={cn("h-2 w-2 rounded-full", s.color)} />{s.label}</div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Card>

            <Card className="p-5">
              <h2 className="font-semibold text-base mb-3">Tags</h2>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {(lead.tags || []).map((t: string) => (
                  <Badge key={t} variant="secondary" className="gap-1">{t}<button type="button" onClick={() => removeTag(t)} aria-label={`Remover tag ${t}`}><X className="h-3 w-3" aria-hidden="true" /></button></Badge>
                ))}
                {(!lead.tags || lead.tags.length === 0) && <span className="text-xs text-muted-foreground">Sem tags</span>}
              </div>
              <div className="flex gap-1.5">
                <Input value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTag()} placeholder="Nova tag" className="h-8 text-xs" />
                <Button size="sm" variant="outline" onClick={addTag} className="h-8"><Plus className="h-3 w-3" /></Button>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="font-semibold text-base mb-3">Atividade</h2>
              <div className="space-y-3">
                {activities.length === 0 && <p className="text-xs text-muted-foreground">Sem atividades ainda.</p>}
                {activities.map((a) => (
                  <div key={a.id} className="text-xs">
                    <p>{a.content}</p>
                    <p className="text-muted-foreground mt-0.5">{new Date(a.created_at).toLocaleString("pt-BR")}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default LeadDetail;
