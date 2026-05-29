import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft, BarChart3, Sparkles, Download, Eye, MousePointerClick,
  CheckCircle2, Timer, TrendingUp, Globe,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, CartesianGrid,
} from "recharts";
import type { FormField } from "@/lib/forms";
import {
  computeFieldDistribution, computeFunnel, aggregateUtm, avgFillTimeMs,
  fmtDuration, fieldLabel, toCSV, downloadCSV,
  type ViewRow, type SubmissionRow, type AnswerRow,
} from "@/lib/analytics";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const RANGES = [
  { value: "7", label: "Últimos 7 dias" },
  { value: "30", label: "Últimos 30 dias" },
  { value: "90", label: "Últimos 90 dias" },
  { value: "all", label: "Todo o período" },
];

const CHART_COLORS = ["hsl(243 82% 62%)", "hsl(280 70% 60%)", "hsl(190 80% 50%)", "hsl(340 75% 60%)", "hsl(160 70% 45%)", "hsl(40 90% 55%)", "hsl(220 60% 50%)"];

const FormAnalytics = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [views, setViews] = useState<ViewRow[]>([]);
  const [subs, setSubs] = useState<SubmissionRow[]>([]);
  const [answers, setAnswers] = useState<AnswerRow[]>([]);
  const [range, setRange] = useState<string>("30");
  const [summary, setSummary] = useState<string>("");
  const [generatingSummary, setGeneratingSummary] = useState(false);

  useEffect(() => {
    if (!user || !id) return;
    (async () => {
      setLoading(true);
      const since = range === "all" ? null : new Date(Date.now() - Number(range) * 86400000).toISOString();
      const [{ data: f }, { data: ff }] = await Promise.all([
        supabase.from("forms").select("*").eq("id", id).eq("owner_id", user.id).maybeSingle(),
        supabase.from("form_fields").select("*").eq("form_id", id).order("position"),
      ]);
      if (!f) { setLoading(false); return; }
      setForm(f);
      setFields((ff || []) as any);

      let viewsQ = supabase.from("form_views").select("*").eq("form_id", id);
      if (since) viewsQ = viewsQ.gte("started_at", since);
      const { data: vrows } = await viewsQ.order("started_at", { ascending: false }).limit(5000);
      setViews((vrows || []) as ViewRow[]);

      let subsQ = supabase.from("form_submissions").select("*").eq("form_id", id);
      if (since) subsQ = subsQ.gte("completed_at", since);
      const { data: srows } = await subsQ.order("completed_at", { ascending: false }).limit(5000);
      const subList = (srows || []) as SubmissionRow[];
      setSubs(subList);

      if (subList.length > 0) {
        const ids = subList.map((s) => s.id);
        const { data: arows } = await supabase
          .from("submission_answers")
          .select("field_id, value, submission_id")
          .in("submission_id", ids);
        setAnswers((arows || []) as AnswerRow[]);
      } else {
        setAnswers([]);
      }
      setLoading(false);
    })();
  }, [user, id, range]);

  // ----- KPIs -----
  const kpis = useMemo(() => {
    const totalViews = views.length;
    const started = views.filter((v) => v.last_field_idx > 0 || v.completed).length;
    const completed = subs.length;
    const convRate = totalViews > 0 ? (completed / totalViews) * 100 : 0;
    const avgFill = avgFillTimeMs(subs);
    const avgScore = subs.length > 0 ? subs.reduce((s, x) => s + (x.score || 0), 0) / subs.length : 0;
    return { totalViews, started, completed, convRate, avgFill, avgScore };
  }, [views, subs]);

  // ----- Funnel & drop-off -----
  const funnel = useMemo(() => computeFunnel(fields, views), [fields, views]);
  const utmBreakdown = useMemo(() => aggregateUtm(views), [views]);
  const distributions = useMemo(
    () => fields.filter((f) => !["welcome", "thank_you", "section", "transition", "image_block", "video_block"].includes(f.type))
                .map((f) => computeFieldDistribution(f, answers)),
    [fields, answers]
  );

  const exportCSV = () => {
    if (subs.length === 0) { toast.error("Sem respostas para exportar"); return; }
    const rows = subs.map((s) => {
      const base: Record<string, any> = {
        submission_id: s.id,
        score: s.score,
        started_at: s.started_at || "",
        completed_at: s.completed_at,
        utm_source: s.metadata?.utm?.utm_source || "",
        utm_medium: s.metadata?.utm?.utm_medium || "",
        utm_campaign: s.metadata?.utm?.utm_campaign || "",
      };
      fields.forEach((f) => {
        const ans = answers.find((a) => a.field_id === f.id && (a as any).submission_id === s.id);
        base[fieldLabel(f)] = ans ? (Array.isArray(ans.value) ? ans.value.join(" | ") : (typeof ans.value === "object" ? JSON.stringify(ans.value) : ans.value)) : "";
      });
      return base;
    });
    downloadCSV(`${form?.slug || "respostas"}-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(rows));
    toast.success("CSV exportado");
  };

  const generateAISummary = async () => {
    if (subs.length === 0) { toast.error("Sem dados suficientes para gerar um resumo"); return; }
    setGeneratingSummary(true);
    try {
      const metrics = {
        form: { title: form?.title, total_fields: fields.length },
        period_days: range === "all" ? "all" : Number(range),
        kpis: {
          views: kpis.totalViews,
          started: kpis.started,
          completed: kpis.completed,
          conversion_rate_pct: Number(kpis.convRate.toFixed(1)),
          avg_fill_seconds: Math.round(kpis.avgFill / 1000),
          avg_score: Number(kpis.avgScore.toFixed(1)),
        },
        funnel: funnel.map((f) => ({ pergunta: f.label, alcancou: f.reached })),
        utm_sources: utmBreakdown,
        distribuicoes: distributions.map((d) => ({
          pergunta: fieldLabel(d.field),
          tipo: d.field.type,
          total_respostas: d.total,
          top: d.counts.slice(0, 5),
          media_numerica: d.numericAvg,
        })),
      };
      const { data, error } = await supabase.functions.invoke("analytics-summary", { body: { metrics } });
      if (error) throw error;
      setSummary(data?.summary || "");
    } catch (e: any) {
      toast.error(e?.message || "Erro ao gerar resumo");
    } finally {
      setGeneratingSummary(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="container max-w-6xl py-8 space-y-4">
          <Skeleton className="h-10 w-64" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1,2,3,4].map((i) => <Skeleton key={i} className="h-24" />)}
          </div>
          <Skeleton className="h-64" />
        </div>
      </AppLayout>
    );
  }

  if (!form) {
    return <AppLayout><div className="container py-12">Formulário não encontrado.</div></AppLayout>;
  }

  return (
    <AppLayout>
      <Helmet>
        <title>Analytics — {form.title} — Marketize Forms</title>
        <meta name="description" content={`Métricas e performance do formulário ${form.title}.`} />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="container max-w-6xl py-8 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <Button asChild variant="ghost" size="sm" className="mb-2 -ml-3">
              <Link to="/forms"><ArrowLeft className="h-4 w-4 mr-1.5" />Formulários</Link>
            </Button>
            <h1 className="font-display text-3xl">Analytics</h1>
            <p className="text-muted-foreground text-sm mt-0.5">{form.title}</p>
          </div>
          <div className="flex items-center gap-2">
            <Select value={range} onValueChange={setRange}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                {RANGES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={exportCSV}>
              <Download className="h-4 w-4 mr-2" />Exportar CSV
            </Button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard icon={Eye} label="Visualizações" value={kpis.totalViews.toLocaleString("pt-BR")} />
          <KpiCard icon={MousePointerClick} label="Iniciaram" value={kpis.started.toLocaleString("pt-BR")} sub={kpis.totalViews > 0 ? `${((kpis.started / kpis.totalViews) * 100).toFixed(1)}% das views` : undefined} />
          <KpiCard icon={CheckCircle2} label="Concluíram" value={kpis.completed.toLocaleString("pt-BR")} sub={`${kpis.convRate.toFixed(1)}% de conversão`} accent />
          <KpiCard icon={Timer} label="Tempo médio" value={fmtDuration(kpis.avgFill)} sub={`Score médio: ${kpis.avgScore.toFixed(1)}`} />
        </div>

        {/* AI Summary */}
        <Card className="p-6 bg-gradient-to-br from-primary/5 to-transparent border-primary/20">
          <div className="flex items-start gap-4">
            <div className="h-10 w-10 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-semibold text-base">Resumo com IA</h2>
              <p className="text-sm text-muted-foreground mb-3">
                {summary ? "Gere novamente para atualizar com base nos dados atuais." : "Insights e recomendações geradas a partir dos dados deste formulário."}
              </p>
              {summary && (
                <div className="prose prose-sm max-w-none whitespace-pre-wrap text-foreground/90 mb-3">
                  {summary}
                </div>
              )}
              <Button size="sm" onClick={generateAISummary} disabled={generatingSummary}>
                <Sparkles className="h-4 w-4 mr-2" />
                {generatingSummary ? "Gerando..." : summary ? "Gerar novamente" : "Gerar resumo"}
              </Button>
            </div>
          </div>
        </Card>

        {/* Funil de conversão */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-base flex items-center gap-2"><TrendingUp className="h-4 w-4 text-primary" />Funil de conversão</h2>
              <p className="text-xs text-muted-foreground">Quantas sessões alcançaram cada pergunta.</p>
            </div>
          </div>
          {funnel.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sem perguntas para exibir.</p>
          ) : (
            <div className="space-y-2">
              {funnel.map((step, i) => {
                const pct = kpis.totalViews > 0 ? (step.reached / kpis.totalViews) * 100 : 0;
                const dropPct = i > 0 && funnel[i - 1].reached > 0
                  ? ((funnel[i - 1].reached - step.reached) / funnel[i - 1].reached) * 100 : 0;
                return (
                  <div key={i} className="group">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium truncate pr-2">{i + 1}. {step.label}</span>
                      <span className="text-muted-foreground tabular-nums whitespace-nowrap">
                        {step.reached} ({pct.toFixed(0)}%)
                        {i > 0 && dropPct > 5 && <span className="ml-2 text-destructive">↓ {dropPct.toFixed(0)}%</span>}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${Math.max(2, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* UTM */}
        {utmBreakdown.length > 0 && (
          <Card className="p-6">
            <h2 className="font-semibold text-base mb-4 flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />Origem do tráfego (UTM)
            </h2>
            <div className="grid md:grid-cols-2 gap-6 items-center">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={utmBreakdown} dataKey="count" nameKey="source" innerRadius={50} outerRadius={80} paddingAngle={2}>
                    {utmBreakdown.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <ul className="space-y-2">
                {utmBreakdown.slice(0, 8).map((u, i) => (
                  <li key={u.source} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-2.5 w-2.5 rounded-sm flex-shrink-0" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span className="truncate">{u.source}</span>
                    </div>
                    <span className="text-muted-foreground tabular-nums">{u.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        )}

        {/* Distribuição por campo */}
        <div>
          <h2 className="font-semibold text-base mb-3 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />Respostas por pergunta
          </h2>
          {distributions.length === 0 ? (
            <Card className="p-12 text-center text-sm text-muted-foreground">
              Sem perguntas com respostas ainda.
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {distributions.map((d) => (
                <Card key={d.field.id} className="p-5">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <h3 className="text-sm font-medium leading-snug">{fieldLabel(d.field)}</h3>
                    <Badge variant="secondary" className="text-[10px]">{d.total} {d.total === 1 ? "resp." : "resp."}</Badge>
                  </div>
                  {d.total === 0 ? (
                    <p className="text-xs text-muted-foreground">Sem respostas neste período.</p>
                  ) : d.counts.length > 0 ? (
                    <ResponsiveContainer width="100%" height={Math.max(140, d.counts.length * 28)}>
                      <BarChart data={d.counts.slice(0, 10)} layout="vertical" margin={{ left: 8, right: 8, top: 4, bottom: 4 }}>
                        <CartesianGrid horizontal={false} stroke="hsl(var(--border) / 0.4)" />
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="label" width={120} tick={{ fontSize: 11 }} interval={0} />
                        <Tooltip cursor={{ fill: "hsl(var(--muted) / 0.4)" }} />
                        <Bar dataKey="count" fill="hsl(243 82% 62%)" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : d.numericAvg != null ? (
                    <div>
                      <p className="text-2xl font-display">{d.numericAvg.toFixed(1)}</p>
                      <p className="text-xs text-muted-foreground">Média das respostas</p>
                    </div>
                  ) : d.samples && d.samples.length > 0 ? (
                    <ul className="space-y-1.5">
                      {d.samples.map((s, i) => (
                        <li key={i} className="text-xs text-muted-foreground truncate border-l-2 border-primary/30 pl-2">"{s}"</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-muted-foreground">Sem dados.</p>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
};

const KpiCard = ({ icon: Icon, label, value, sub, accent }: { icon: any; label: string; value: string; sub?: string; accent?: boolean }) => (
  <Card className={cn("p-5", accent && "bg-gradient-to-br from-primary/8 to-transparent border-primary/30")}>
    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
      <Icon className="h-3.5 w-3.5" />{label}
    </div>
    <p className="font-display text-3xl tabular-nums">{value}</p>
    {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
  </Card>
);

export default FormAnalytics;
