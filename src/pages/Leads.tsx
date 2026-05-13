import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { DndContext, DragEndEvent, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, Search, Download, ArrowRight, Mail, Phone } from "lucide-react";
import { STAGES, scoreColor, scoreLabel } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const Leads = () => {
  const { user } = useAuth();
  const [leads, setLeads] = useState<any[]>([]);
  const [forms, setForms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"list" | "kanban">("list");
  const [search, setSearch] = useState("");
  const [formFilter, setFormFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [{ data: l }, { data: f }] = await Promise.all([
      supabase.from("leads").select("*").eq("owner_id", user.id).order("created_at", { ascending: false }),
      supabase.from("forms").select("id, title").eq("owner_id", user.id),
    ]);
    setLeads(l || []); setForms(f || []); setLoading(false);
  };
  useEffect(() => { if (user) load(); }, [user]);

  const filtered = useMemo(() => leads.filter((l) => {
    if (search && !(l.name?.toLowerCase().includes(search.toLowerCase()) || l.email?.toLowerCase().includes(search.toLowerCase()))) return false;
    if (formFilter !== "all" && l.form_id !== formFilter) return false;
    if (stageFilter !== "all" && l.stage !== stageFilter) return false;
    return true;
  }), [leads, search, formFilter, stageFilter]);

  const moveStage = async (leadId: string, stage: string) => {
    setLeads((arr) => arr.map((l) => l.id === leadId ? { ...l, stage } : l));
    await supabase.from("leads").update({ stage: stage as any }).eq("id", leadId);
    await supabase.from("lead_activities").insert({ lead_id: leadId, type: "stage_changed", content: `Movido para ${STAGES.find((s) => s.value === stage)?.label}` });
  };

  const exportCsv = () => {
    const headers = ["Nome", "Email", "Telefone", "Score", "Estágio", "Formulário", "Tags", "Criado em"];
    const rows = filtered.map((l) => [
      l.name || "", l.email || "", l.phone || "", l.score, STAGES.find((s) => s.value === l.stage)?.label || l.stage,
      forms.find((f) => f.id === l.form_id)?.title || "", (l.tags || []).join("|"),
      new Date(l.created_at).toLocaleString("pt-BR"),
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success(`${rows.length} leads exportados`);
  };

  return (
    <AppLayout>
      <Helmet>
        <title>Leads — Marketize Forms</title>
        <meta name="description" content="Visualize, filtre e gerencie todos os leads capturados pelos seus formulários." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="container max-w-7xl py-8">
        <div className="flex items-end justify-between mb-6 gap-4 flex-wrap">
          <div>
            <h1 className="font-display text-4xl mb-2">Leads</h1>
            <p className="text-muted-foreground">{filtered.length} {filtered.length === 1 ? "lead" : "leads"}</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={exportCsv} variant="outline" disabled={filtered.length === 0}><Download className="h-4 w-4 mr-1.5" />Exportar CSV</Button>
            <Tabs value={view} onValueChange={(v) => setView(v as any)}>
              <TabsList>
                <TabsTrigger value="list">Lista</TabsTrigger>
                <TabsTrigger value="kanban">Kanban</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>

        <div className="flex gap-2 mb-6 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar por nome ou email..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={formFilter} onValueChange={setFormFilter}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Formulário" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os formulários</SelectItem>
              {forms.map((f) => <SelectItem key={f.id} value={f.id}>{f.title}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={stageFilter} onValueChange={setStageFilter}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Estágio" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os estágios</SelectItem>
              {STAGES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {loading ? <p className="text-muted-foreground">Carregando...</p> : filtered.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="h-12 w-12 rounded-2xl bg-primary-soft mx-auto mb-4 flex items-center justify-center">
              <Users className="h-6 w-6 text-primary" />
            </div>
            <h2 className="font-display text-2xl mb-2">Nenhum lead encontrado</h2>
            <p className="text-muted-foreground">Publique um formulário para começar a capturar.</p>
          </Card>
        ) : view === "list" ? (
          <ListView leads={filtered} forms={forms} />
        ) : (
          <KanbanView leads={filtered} onMove={moveStage} />
        )}
      </div>
    </AppLayout>
  );
};

const ListView = ({ leads, forms }: any) => (
  <Card className="overflow-hidden">
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Lead</th>
            <th className="px-4 py-3">Contato</th>
            <th className="px-4 py-3">Score</th>
            <th className="px-4 py-3">Estágio</th>
            <th className="px-4 py-3">Origem</th>
            <th className="px-4 py-3">Recebido</th>
            <th className="px-4 py-3 w-10"></th>
          </tr>
        </thead>
        <tbody>
          {leads.map((l: any) => (
            <tr key={l.id} className="border-t border-border hover:bg-muted/30 transition-colors">
              <td className="px-4 py-3">
                <Link to={`/leads/${l.id}`} className="font-medium hover:text-primary">{l.name || "—"}</Link>
              </td>
              <td className="px-4 py-3 text-sm text-muted-foreground">
                <div className="space-y-0.5">
                  {l.email && <div className="flex items-center gap-1.5"><Mail className="h-3 w-3" />{l.email}</div>}
                  {l.phone && <div className="flex items-center gap-1.5"><Phone className="h-3 w-3" />{l.phone}</div>}
                </div>
              </td>
              <td className="px-4 py-3"><span className={cn("px-2 py-1 rounded-md text-xs font-medium border", scoreColor(l.score))}>{l.score} · {scoreLabel(l.score)}</span></td>
              <td className="px-4 py-3"><Badge variant="secondary">{STAGES.find((s) => s.value === l.stage)?.label || l.stage}</Badge></td>
              <td className="px-4 py-3 text-sm text-muted-foreground">{forms.find((f: any) => f.id === l.form_id)?.title || "—"}</td>
              <td className="px-4 py-3 text-sm text-muted-foreground">{new Date(l.created_at).toLocaleDateString("pt-BR")}</td>
              <td className="px-4 py-3"><Link to={`/leads/${l.id}`}><ArrowRight className="h-4 w-4 text-muted-foreground" /></Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </Card>
);

const KanbanView = ({ leads, onMove }: { leads: any[]; onMove: (id: string, stage: string) => void }) => {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over) return;
    onMove(String(e.active.id), String(e.over.id));
  };
  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {STAGES.map((stage) => {
          const items = leads.filter((l) => l.stage === stage.value);
          const total = items.reduce((s, l) => s + (l.score || 0), 0);
          return (
            <KanbanColumn key={stage.value} stage={stage} count={items.length} total={total}>
              {items.map((l) => <KanbanCard key={l.id} lead={l} />)}
            </KanbanColumn>
          );
        })}
      </div>
    </DndContext>
  );
};

const KanbanColumn = ({ stage, count, total, children }: any) => {
  const { setNodeRef, isOver } = useDroppable({ id: stage.value });
  return (
    <div ref={setNodeRef} className={cn("flex-shrink-0 w-72 bg-muted/30 rounded-xl p-3 transition-colors", isOver && "bg-primary-soft")}>
      <div className="flex items-center gap-2 mb-3 px-1">
        <span className={cn("h-2 w-2 rounded-full", stage.color)} />
        <span className="font-medium text-sm">{stage.label}</span>
        <span className="text-xs text-muted-foreground ml-auto">{count} · {total} pts</span>
      </div>
      <div className="space-y-2 min-h-[100px]">{children}</div>
    </div>
  );
};

const KanbanCard = ({ lead }: { lead: any }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: lead.id });
  const style = transform ? { transform: `translate(${transform.x}px, ${transform.y}px)`, zIndex: 50 } : undefined;
  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}
      className={cn("p-3 bg-card rounded-lg border border-border shadow-elev-sm cursor-grab active:cursor-grabbing hover:shadow-elev-md transition-shadow", isDragging && "opacity-50")}>
      <Link to={`/leads/${lead.id}`} onClick={(e) => e.stopPropagation()} className="block">
        <p className="font-medium text-sm mb-1 truncate">{lead.name || lead.email || "Sem nome"}</p>
        {lead.email && <p className="text-xs text-muted-foreground truncate">{lead.email}</p>}
        <div className="flex items-center justify-between mt-2">
          <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-medium border", scoreColor(lead.score))}>{lead.score}</span>
          <span className="text-[10px] text-muted-foreground">{new Date(lead.created_at).toLocaleDateString("pt-BR")}</span>
        </div>
      </Link>
    </div>
  );
};

export default Leads;
