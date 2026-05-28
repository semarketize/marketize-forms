import { useEffect, useState, useCallback } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { DndContext, DragEndEvent, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { ArrowLeft, GripVertical, Trash2, Plus, Loader2, Eye, Share2, X, Sparkles, Minus, CheckCircle2, Type, AlignLeft, AlignCenter, AlignRight, Mail, Phone, Hash, CircleDot, CheckSquare, ChevronDown, ToggleLeft, Calendar, Upload, Star, Gauge, BarChart3, IdCard, Building2, MapPin, Cake, DollarSign, Users, Map, Compass, TrendingUp, Briefcase, Building, Palette, Image as ImageIcon, Video, Hourglass } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FIELD_LIBRARY, FormField, FieldType, defaultFieldValues, HAS_OPTIONS, SCOREABLE, NON_INPUT_FIELDS, normalizeTheme, Theme, RADIUS_MAP } from "@/lib/forms";
import { PRESET_OPTIONS_BY_TYPE } from "@/lib/presetOptions";
import { DesignPanel } from "@/components/form-design/DesignPanel";
import { ColorPicker } from "@/components/form-design/ColorPicker";
import { LivePreview } from "@/components/form-design/LivePreview";
import { ImageUploader } from "@/components/form-design/ImageUploader";
import { cn } from "@/lib/utils";
import { AITweakDialog } from "@/components/form-ai/AITweakDialog";

const ICONS: Record<string, any> = { Sparkles, Minus, CheckCircle2, Type, AlignLeft, Mail, Phone, Hash, CircleDot, CheckSquare, ChevronDown, ToggleLeft, Calendar, Upload, Star, Gauge, BarChart3, IdCard, Building2, MapPin, Cake, DollarSign, Users, Map, Compass, TrendingUp, Briefcase, Building, Image: ImageIcon, Video, Hourglass };

const FormEditor = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState<any>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("build");
  const [aiOpen, setAiOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    if (!user || !id) return;
    (async () => {
      // 🔒 Defesa em profundidade — owner_id explícito além da RLS.
      const [{ data: f }, { data: fs }] = await Promise.all([
        supabase.from("forms").select("*").eq("id", id).eq("owner_id", user.id).maybeSingle(),
        supabase.from("form_fields").select("*").eq("form_id", id).order("position"),
      ]);
      setForm(f);
      setFields((fs || []) as any);
      if (fs && fs.length > 0) setSelectedId(fs[0].id);
      setLoading(false);
    })();
  }, [id, user]);

  const updateForm = (patch: Partial<any>) => setForm((p: any) => ({ ...p, ...patch }));

  const updateTheme = useCallback(async (patch: Partial<Theme>) => {
    if (!form || !user) return;
    const current = normalizeTheme(form.theme);
    const next: Theme = {
      ...current,
      ...patch,
      button: patch.button ? { ...current.button, ...patch.button } : current.button,
    };
    setForm((p: any) => ({ ...p, theme: next }));
    const { error } = await supabase.from("forms").update({ theme: next as any })
      .eq("id", form.id).eq("owner_id", user.id);
    if (error) toast.error("Não foi possível salvar a aparência");
  }, [form, user]);

  const addField = async (type: FieldType) => {
    if (!id || !user) return;
    const { data: ownCheck } = await supabase
      .from("forms").select("id").eq("id", id).eq("owner_id", user.id).maybeSingle();
    if (!ownCheck) { toast.error("Acesso negado"); return; }
    const defaults = defaultFieldValues(type);
    // Preenche opções para tipos de qualificação prontos
    const presetFactory = PRESET_OPTIONS_BY_TYPE[type as string];
    if (presetFactory && (!defaults.options || defaults.options.length === 0)) {
      defaults.options = presetFactory();
    }
    const position = fields.length;
    const { data, error } = await supabase.from("form_fields").insert({
      form_id: id, type, position, ...defaults,
    } as any).select().single();
    if (error) { toast.error(error.message); return; }
    setFields((f) => [...f, data as any]);
    setSelectedId(data.id);
  };

  const updateField = async (fieldId: string, patch: Partial<FormField>) => {
    setFields((arr) => arr.map((f) => f.id === fieldId ? { ...f, ...patch } : f));
    // RLS já valida via EXISTS forms.owner_id = auth.uid()
    await supabase.from("form_fields").update(patch as any).eq("id", fieldId);
  };

  const deleteField = async (fieldId: string) => {
    setFields((arr) => arr.filter((f) => f.id !== fieldId));
    if (selectedId === fieldId) setSelectedId(null);
    await supabase.from("form_fields").delete().eq("id", fieldId);
  };

  const onDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = fields.findIndex((f) => f.id === active.id);
    const newIdx = fields.findIndex((f) => f.id === over.id);
    const reordered = arrayMove(fields, oldIdx, newIdx).map((f, i) => ({ ...f, position: i }));
    setFields(reordered);
    await Promise.all(reordered.map((f) => supabase.from("form_fields").update({ position: f.position }).eq("id", f.id)));
  };

  const saveForm = useCallback(async () => {
    if (!form || !user) return;
    setSaving(true);
    // 🔒 owner_id no WHERE como defesa em profundidade
    const { error } = await supabase.from("forms").update({
      title: form.title, description: form.description, settings: form.settings, theme: form.theme,
    }).eq("id", form.id).eq("owner_id", user.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Salvo");
  }, [form, user]);

  const togglePublish = async () => {
    if (!form || !user) return;
    const newStatus = form.status === "published" ? "draft" : "published";
    const { error } = await supabase.from("forms")
      .update({ status: newStatus })
      .eq("id", form.id).eq("owner_id", user.id);
    if (error) { toast.error(error.message); return; }
    setForm({ ...form, status: newStatus });
    toast.success(newStatus === "published" ? "Formulário publicado!" : "Formulário despublicado");
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!form) return <div className="min-h-screen flex items-center justify-center">Formulário não encontrado</div>;

  const selected = fields.find((f) => f.id === selectedId);

  return (
    <div className="h-screen flex flex-col bg-muted/30">
      <Helmet>
        <title>{`Editar: ${form.title || "Formulário"} — Marketize Forms`}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      {/* Top bar */}
      <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4 gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <Button asChild variant="ghost" size="icon" aria-label="Voltar para meus formulários"><Link to="/forms"><ArrowLeft className="h-4 w-4" aria-hidden="true" /></Link></Button>
          <Logo showWordmark={false} />
          <Input value={form.title} onChange={(e) => updateForm({ title: e.target.value })} onBlur={saveForm}
            className="border-0 bg-transparent text-base font-medium h-8 max-w-md focus-visible:ring-1" />
        </div>
        <div className="flex items-center gap-2">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="build">Construir</TabsTrigger>
              <TabsTrigger value="design">Design</TabsTrigger>
              <TabsTrigger value="share">Compartilhar</TabsTrigger>
              <TabsTrigger value="settings">Ajustes</TabsTrigger>
            </TabsList>
          </Tabs>
          <Separator orientation="vertical" className="h-6 mx-1" />
          {tab === "build" && (
            <Button variant="outline" size="sm" onClick={() => setAiOpen(true)} aria-label="Ajustar com IA">
              <Sparkles className="h-4 w-4 mr-1.5 text-primary" />Ajustar com IA
            </Button>
          )}
          <Button asChild variant="outline" size="sm"><Link to={`/f/${form.slug}`} target="_blank"><Eye className="h-4 w-4 mr-1.5" />Preview</Link></Button>
          <Button onClick={togglePublish} size="sm" variant={form.status === "published" ? "secondary" : "default"} className={form.status === "published" ? "" : "shadow-glow"}>
            {form.status === "published" ? "Publicado" : "Publicar"}
          </Button>
        </div>
      </header>

      {tab === "build" && (
        <div className="flex-1 grid grid-cols-1 md:grid-cols-[260px_1fr_340px] overflow-hidden">
          {/* Left: field library */}
          <aside className="border-r border-border bg-card overflow-y-auto p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground px-2 mb-2 font-semibold">Adicionar campo</p>
            {Object.entries(groupBy(FIELD_LIBRARY, "group")).map(([group, items]) => (
              <div key={group} className="mb-4">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-2 mb-1">{group}</p>
                <div className="space-y-1">
                  {items.map((item) => {
                    const Icon = ICONS[item.icon] || Type;
                    return (
                      <button key={item.type} onClick={() => addField(item.type)}
                        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm hover:bg-muted transition-colors text-left">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </aside>

          {/* Center: canvas */}
          <main className="overflow-y-auto p-6">
            <div className="max-w-2xl mx-auto">
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={fields.map((f) => f.id)} strategy={verticalListSortingStrategy}>
                  {fields.length === 0 ? (
                    <Card className="p-12 text-center border-dashed">
                      <p className="text-muted-foreground mb-4">Adicione seu primeiro campo no painel à esquerda</p>
                      <Button onClick={() => addField("welcome")} variant="outline"><Plus className="h-4 w-4 mr-1.5" />Tela de boas-vindas</Button>
                    </Card>
                  ) : (
                    <div className="space-y-2">
                      {fields.map((field, idx) => (
                        <SortableFieldCard key={field.id} field={field} index={idx} selected={selectedId === field.id}
                          onSelect={() => setSelectedId(field.id)} onDelete={() => deleteField(field.id)} />
                      ))}
                    </div>
                  )}
                </SortableContext>
              </DndContext>
            </div>
          </main>

          {/* Right: properties */}
          <aside className="border-l border-border bg-card overflow-y-auto">
            {selected ? (
              <FieldProperties field={selected} fields={fields} theme={normalizeTheme(form.theme)} onChangeTheme={updateTheme} onChange={(patch) => updateField(selected.id, patch)} />
            ) : (
              <div className="p-6 text-center text-sm text-muted-foreground">Selecione um campo para editar</div>
            )}
          </aside>
        </div>
      )}

      {tab === "design" && (
        <div className="flex-1 grid grid-cols-1 md:grid-cols-[380px_1fr] overflow-hidden">
          <aside className="border-r border-border bg-card overflow-y-auto">
            <DesignPanel
              theme={normalizeTheme(form.theme)}
              onChange={async (newTheme) => {
                setForm((p: any) => ({ ...p, theme: newTheme }));
                const { error } = await supabase
                  .from("forms")
                  .update({ theme: newTheme as any })
                  .eq("id", form.id)
                  .eq("owner_id", user!.id);
                if (error) toast.error("Não foi possível salvar o design");
              }}
            />
          </aside>
          <main className="bg-muted/30 p-6 overflow-hidden">
            <LivePreview slug={form.slug} theme={normalizeTheme(form.theme)} className="h-full" />
          </main>
        </div>
      )}

      {tab === "share" && <ShareTab form={form} />}
      {tab === "settings" && <SettingsTab form={form} updateForm={updateForm} onSave={saveForm} saving={saving} />}

      <AITweakDialog
        open={aiOpen}
        onOpenChange={setAiOpen}
        form={{ id: form.id, title: form.title, description: form.description }}
        fields={fields}
        onApplied={async (newForm) => {
          // refetch fields after AI replacement
          const { data: fs } = await supabase.from("form_fields").select("*").eq("form_id", form.id).order("position");
          setFields((fs || []) as any);
          setSelectedId((fs && fs[0]?.id) || null);
          setForm((p: any) => ({ ...p, title: newForm.title, description: newForm.description ?? null }));
        }}
      />
    </div>
  );
};

function groupBy<T>(arr: T[], key: keyof T): Record<string, T[]> {
  return arr.reduce((acc, item) => {
    const k = String(item[key]);
    (acc[k] = acc[k] || []).push(item);
    return acc;
  }, {} as Record<string, T[]>);
}

const SortableFieldCard = ({ field, index, selected, onSelect, onDelete }: any) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const Icon = ICONS[FIELD_LIBRARY.find((f) => f.type === field.type)?.icon || "Type"] || Type;
  return (
    <div ref={setNodeRef} style={style} onClick={onSelect}
      className={cn("group flex items-start gap-3 p-4 rounded-xl bg-card border cursor-pointer transition-all",
        selected ? "border-primary shadow-elev-md ring-2 ring-primary/20" : "border-border hover:border-border/80")}>
      <button {...attributes} {...listeners} className="touch-none cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground mt-1">
        <GripVertical className="h-4 w-4" />
      </button>
      <div className="h-8 w-8 rounded-lg bg-primary-soft flex items-center justify-center flex-shrink-0">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-xs text-muted-foreground">#{index + 1}</span>
          {field.required && <Badge variant="secondary" className="text-[10px] h-4">obrigatório</Badge>}
        </div>
        <p className="font-medium text-sm truncate">{field.label || "(sem título)"}</p>
        {field.description && <p className="text-xs text-muted-foreground truncate">{field.description}</p>}
      </div>
      <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100" onClick={(e) => { e.stopPropagation(); onDelete(); }}>
        <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>
    </div>
  );
};

const FieldProperties = ({ field, fields, theme, onChange, onChangeTheme }: { field: FormField; fields: FormField[]; theme: Theme; onChange: (p: Partial<FormField>) => void; onChangeTheme: (patch: Partial<Theme>) => void }) => {
  const updateOption = (idx: number, patch: Partial<{ label: string; value: string }>) => {
    const next = [...field.options];
    next[idx] = { ...next[idx], ...patch };
    onChange({ options: next });
  };
  const addOption = () => onChange({ options: [...field.options, { id: crypto.randomUUID(), label: `Opção ${field.options.length + 1}`, value: `opcao_${field.options.length + 1}` }] });
  const removeOption = (idx: number) => onChange({ options: field.options.filter((_, i) => i !== idx) });

  const updateScore = (key: string, weight: number) => {
    onChange({ score_weights: { ...field.score_weights, [key]: weight } });
  };

  const align: "left" | "center" | "right" =
    (field.validation as any)?.align ??
    (NON_INPUT_FIELDS.includes(field.type) ? "center" : "left");

  const setAlign = (v: string) => {
    if (!v) return;
    onChange({ validation: { ...(field.validation || {}), align: v } as any });
  };

  return (
    <div className="p-5 space-y-5">
      <div>
        <Label className="text-xs uppercase tracking-wide text-muted-foreground">Pergunta</Label>
        <Input value={field.label} onChange={(e) => onChange({ label: e.target.value })} className="mt-1.5" />
      </div>
      {field.type !== "section" && (
        <div>
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">Descrição</Label>
          <Textarea value={field.description || ""} onChange={(e) => onChange({ description: e.target.value })} className="mt-1.5 min-h-[60px]" />
        </div>
      )}
      {["short_text", "long_text", "email", "phone", "number"].includes(field.type) && (
        <div>
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">Placeholder</Label>
          <Input value={field.placeholder || ""} onChange={(e) => onChange({ placeholder: e.target.value })} className="mt-1.5" />
        </div>
      )}
      {(field.type === "image_block" || field.type === "video_block" || field.type === "transition") && (
        <ContentBlockEditor field={field} onChange={onChange} />
      )}
      {!NON_INPUT_FIELDS.includes(field.type) && (

        <div className="flex items-center justify-between">
          <Label>Obrigatório</Label>
          <Switch checked={field.required} onCheckedChange={(v) => onChange({ required: v })} />
        </div>
      )}

      <Separator />
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="h-3.5 w-3.5 text-primary" />
          <Label className="text-xs uppercase tracking-wide">Layout & aparência</Label>
        </div>

        <div>
          <Label className="text-[11px] text-muted-foreground mb-1.5 block">Alinhamento do conteúdo</Label>
          <ToggleGroup type="single" value={align} onValueChange={setAlign} className="justify-start">
            <ToggleGroupItem value="left" aria-label="Alinhar à esquerda" className="h-8 w-8 p-0"><AlignLeft className="h-4 w-4" /></ToggleGroupItem>
            <ToggleGroupItem value="center" aria-label="Centralizar" className="h-8 w-8 p-0"><AlignCenter className="h-4 w-4" /></ToggleGroupItem>
            <ToggleGroupItem value="right" aria-label="Alinhar à direita" className="h-8 w-8 p-0"><AlignRight className="h-4 w-4" /></ToggleGroupItem>
          </ToggleGroup>
          <p className="text-[10px] text-muted-foreground mt-1">Aplica ao título, descrição e botão deste passo.</p>
        </div>

        <div>
          <Label className="text-[11px] text-muted-foreground mb-1.5 block">Cor do botão (tema)</Label>
          <ColorPicker value={theme.primary} onChange={(v) => onChangeTheme({ primary: v })} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-[11px] text-muted-foreground mb-1.5 block">Estilo</Label>
            <Select value={theme.button.style} onValueChange={(v: any) => onChangeTheme({ button: { style: v } as any })}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="solid">Sólido</SelectItem>
                <SelectItem value="outline">Contorno</SelectItem>
                <SelectItem value="soft">Suave</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[11px] text-muted-foreground mb-1.5 block">Cantos</Label>
            <Select value={theme.button.radius} onValueChange={(v: any) => onChangeTheme({ button: { radius: v } as any })}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Reto</SelectItem>
                <SelectItem value="sm">Leve</SelectItem>
                <SelectItem value="md">Médio</SelectItem>
                <SelectItem value="lg">Arredondado</SelectItem>
                <SelectItem value="full">Pílula</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <p className="text-[10px] text-muted-foreground -mt-2">Cor e estilo aplicam ao tema inteiro do formulário.</p>
      </div>



      {HAS_OPTIONS.includes(field.type) && (
        <div>
          <Label className="text-xs uppercase tracking-wide text-muted-foreground mb-2 block">Opções</Label>
          <div className="space-y-2">
            {field.options.map((opt, idx) => (
              <div key={opt.id} className="flex gap-2 items-center">
                <Input value={opt.label} onChange={(e) => updateOption(idx, { label: e.target.value, value: e.target.value.toLowerCase().replace(/\s+/g, "_").slice(0, 30) })} className="flex-1" />
                <Button variant="ghost" size="icon" onClick={() => removeOption(idx)}><X className="h-3.5 w-3.5" /></Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={addOption} className="w-full"><Plus className="h-3.5 w-3.5 mr-1" />Adicionar opção</Button>
          </div>
        </div>
      )}

      {SCOREABLE.includes(field.type) && (
        <div>
          <Separator />
          <div className="pt-4">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <Label className="text-xs uppercase tracking-wide">Lead Score</Label>
            </div>
            <p className="text-xs text-muted-foreground mb-3">Pontos atribuídos a cada resposta (0–100 total)</p>
            <ScoreEditor field={field} onUpdate={updateScore} />
          </div>
        </div>
      )}

      {!NON_INPUT_FIELDS.includes(field.type) && (
        <div>
          <Separator />
          <div className="pt-4 space-y-3">
            <Label className="text-xs uppercase tracking-wide text-muted-foreground block">Mídia da pergunta</Label>
            <ImageUploader
              value={(field.validation as any)?.image?.url}
              onChange={(url) =>
                onChange({
                  validation: {
                    ...(field.validation || {}),
                    image: url
                      ? { url, layout: (field.validation as any)?.image?.layout || "right" }
                      : undefined,
                  } as any,
                })
              }
              label="Adicionar imagem"
            />
            {(field.validation as any)?.image?.url && (
              <Select
                value={(field.validation as any).image.layout}
                onValueChange={(v) =>
                  onChange({
                    validation: {
                      ...(field.validation || {}),
                      image: { ...(field.validation as any).image, layout: v },
                    } as any,
                  })
                }
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="right">À direita</SelectItem>
                  <SelectItem value="left">À esquerda</SelectItem>
                  <SelectItem value="top">Acima</SelectItem>
                  <SelectItem value="background">Fundo da tela</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
      )}

      {!NON_INPUT_FIELDS.includes(field.type) && (
        <ValidationEditor field={field} onChange={onChange} />
      )}

      {!NON_INPUT_FIELDS.includes(field.type) && (
        <div>
          <Separator />
          <div className="pt-4">
            <Label className="text-xs uppercase tracking-wide text-muted-foreground mb-2 block">Lógica condicional</Label>
            <LogicEditor field={field} fields={fields} onChange={(logic) => onChange({ logic })} />
          </div>
        </div>
      )}
    </div>
  );
};

const TEXT_FIELDS = ["short_text", "long_text", "email"];
const NUMBER_FIELDS = ["number", "currency"];

const ContentBlockEditor = ({ field, onChange }: { field: FormField; onChange: (p: Partial<FormField>) => void }) => {
  const v = (field.validation || {}) as any;
  const setV = (patch: Record<string, any>) => onChange({ validation: { ...v, ...patch } as any });
  if (field.type === "image_block") {
    return (
      <div className="space-y-3">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground block">Imagem do bloco</Label>
        <ImageUploader value={v.url} onChange={(url) => setV({ url })} label="Selecionar imagem" />
        <div>
          <Label className="text-[11px] text-muted-foreground mb-1 block">Tamanho</Label>
          <Select value={v.layout || "full"} onValueChange={(val) => setV({ layout: val })}>
            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="small">Pequeno</SelectItem>
              <SelectItem value="medium">Médio</SelectItem>
              <SelectItem value="full">Largura total</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-[11px] text-muted-foreground mb-1 block">Texto alternativo (acessibilidade)</Label>
          <Input value={v.alt || ""} onChange={(e) => setV({ alt: e.target.value })} placeholder="Descreva a imagem" className="h-9" />
        </div>
      </div>
    );
  }
  if (field.type === "video_block") {
    return (
      <div className="space-y-3">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground block">Vídeo (YouTube, Vimeo ou MP4)</Label>
        <Input value={v.url || ""} onChange={(e) => setV({ url: e.target.value })} placeholder="https://youtu.be/..." className="h-9" />
        <p className="text-[10px] text-muted-foreground">Cole a URL pública. Aceita YouTube, Vimeo e arquivos .mp4 diretos.</p>
        <div className="flex items-center justify-between">
          <Label className="text-sm">Autoplay (silencioso)</Label>
          <Switch checked={!!v.autoplay} onCheckedChange={(val) => setV({ autoplay: val })} />
        </div>
        <div className="flex items-center justify-between">
          <Label className="text-sm">Exigir assistir até o fim</Label>
          <Switch checked={!!v.requireWatch} onCheckedChange={(val) => setV({ requireWatch: val })} />
        </div>
      </div>
    );
  }
  // transition
  return (
    <div className="space-y-3">
      <Label className="text-xs uppercase tracking-wide text-muted-foreground block">Tela de transição</Label>
      <p className="text-[11px] text-muted-foreground">Uma tela curta entre perguntas. Ótima para dividir seções ou criar suspense.</p>
      <div className="flex items-center justify-between">
        <Label className="text-sm">Avançar automaticamente</Label>
        <Switch checked={!!v.autoAdvance} onCheckedChange={(val) => setV({ autoAdvance: val })} />
      </div>
      {v.autoAdvance && (
        <div>
          <Label className="text-[11px] text-muted-foreground mb-1 block">Duração (segundos)</Label>
          <Input type="number" min={1} max={20} value={v.duration ?? 3} onChange={(e) => setV({ duration: Number(e.target.value) || 3 })} className="h-9 w-24" />
        </div>
      )}
    </div>
  );
};

const ValidationEditor = ({ field, onChange }: { field: FormField; onChange: (p: Partial<FormField>) => void }) => {
  const v = (field.validation || {}) as any;
  const setV = (patch: Record<string, any>) => {
    const next = { ...v, ...patch };
    // strip empty strings so we don't persist noise
    Object.keys(patch).forEach((k) => { if (next[k] === "" || next[k] == null) delete next[k]; });
    onChange({ validation: next });
  };
  const isText = TEXT_FIELDS.includes(field.type);
  const isNumber = NUMBER_FIELDS.includes(field.type);
  if (!isText && !isNumber) return null;
  return (
    <div>
      <Separator />
      <div className="pt-4 space-y-3">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground block">Validação avançada</Label>

        {isText && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1 block">Mín. caracteres</Label>
              <Input type="number" min={0} value={v.minLength ?? ""} onChange={(e) => setV({ minLength: e.target.value === "" ? "" : Number(e.target.value) })} className="h-9" />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1 block">Máx. caracteres</Label>
              <Input type="number" min={1} value={v.maxLength ?? ""} onChange={(e) => setV({ maxLength: e.target.value === "" ? "" : Number(e.target.value) })} className="h-9" />
            </div>
          </div>
        )}

        {isNumber && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1 block">Valor mínimo</Label>
              <Input type="number" value={v.min ?? ""} onChange={(e) => setV({ min: e.target.value === "" ? "" : Number(e.target.value) })} className="h-9" />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1 block">Valor máximo</Label>
              <Input type="number" value={v.max ?? ""} onChange={(e) => setV({ max: e.target.value === "" ? "" : Number(e.target.value) })} className="h-9" />
            </div>
          </div>
        )}

        {isText && (
          <div>
            <Label className="text-[11px] text-muted-foreground mb-1 block">Regex personalizada (opcional)</Label>
            <Input value={v.regex ?? ""} placeholder="^[A-Za-z]+$" onChange={(e) => setV({ regex: e.target.value })} className="h-9 font-mono text-xs" />
          </div>
        )}

        <div>
          <Label className="text-[11px] text-muted-foreground mb-1 block">Mensagem de erro personalizada (opcional)</Label>
          <Input value={v.errorMessage ?? ""} placeholder="Ex: Digite um nome válido" onChange={(e) => setV({ errorMessage: e.target.value })} className="h-9" />
        </div>
      </div>
    </div>
  );
};

const ScoreEditor = ({ field, onUpdate }: { field: FormField; onUpdate: (k: string, v: number) => void }) => {
  let keys: string[] = [];
  if (HAS_OPTIONS.includes(field.type)) keys = field.options.map((o) => o.value);
  else if (field.type === "yes_no") keys = ["yes", "no"];
  else if (field.type === "rating") keys = Array.from({ length: 5 }, (_, i) => String(i + 1));
  else if (field.type === "nps") keys = Array.from({ length: 11 }, (_, i) => String(i));
  else if (field.type === "scale") keys = Array.from({ length: (field.validation?.max || 10) }, (_, i) => String(i + 1));

  const labelFor = (k: string) => {
    if (HAS_OPTIONS.includes(field.type)) return field.options.find((o) => o.value === k)?.label || k;
    if (field.type === "yes_no") return k === "yes" ? "Sim" : "Não";
    return k;
  };

  return (
    <div className="space-y-1.5 max-h-60 overflow-y-auto">
      {keys.map((k) => (
        <div key={k} className="flex items-center gap-2">
          <span className="text-xs flex-1 truncate">{labelFor(k)}</span>
          <Input type="number" value={field.score_weights?.[k] ?? 0}
            onChange={(e) => onUpdate(k, Number(e.target.value))} className="w-20 h-8" />
        </div>
      ))}
    </div>
  );
};

const LogicEditor = ({ field, fields, onChange }: { field: FormField; fields: FormField[]; onChange: (l: any[]) => void }) => {
  const targets = fields.filter((f) => f.id !== field.id);
  const addRule = () => onChange([...(field.logic || []), { id: crypto.randomUUID(), operator: "equals", value: "", action: "jump_to", targetFieldId: targets[0]?.id }]);
  const updateRule = (idx: number, patch: any) => {
    const next = [...field.logic];
    next[idx] = { ...next[idx], ...patch };
    onChange(next);
  };
  const removeRule = (idx: number) => onChange(field.logic.filter((_, i) => i !== idx));
  const hasOptions = HAS_OPTIONS.includes(field.type) || field.type === "yes_no";
  const optionList: { value: string; label: string }[] = field.type === "yes_no"
    ? [{ value: "yes", label: "Sim" }, { value: "no", label: "Não" }]
    : (field.options || []).map((o) => ({ value: o.value, label: o.label }));

  return (
    <div className="space-y-3">
      {(field.logic || []).length === 0 && (
        <p className="text-[11px] text-muted-foreground bg-muted/40 rounded-lg p-2.5">
          Crie regras como <em>"se a resposta for X, pule para Y"</em> ou <em>"finalize o formulário"</em>.
        </p>
      )}
      {(field.logic || []).map((rule, idx) => {
        const needsValue = rule.operator !== "is_empty" && rule.operator !== "is_not_empty";
        return (
          <Card key={rule.id} className="p-3 space-y-2 bg-muted/30">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium">Se a resposta...</span>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeRule(idx)}><X className="h-3 w-3" /></Button>
            </div>
            <div className="flex gap-1.5">
              <Select value={rule.operator} onValueChange={(v) => updateRule(idx, { operator: v })}>
                <SelectTrigger className="h-8 text-xs flex-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="equals">é igual a</SelectItem>
                  <SelectItem value="not_equals">é diferente de</SelectItem>
                  <SelectItem value="contains">contém</SelectItem>
                  <SelectItem value="greater_than">maior que</SelectItem>
                  <SelectItem value="less_than">menor que</SelectItem>
                  <SelectItem value="is_empty">está vazia</SelectItem>
                  <SelectItem value="is_not_empty">não está vazia</SelectItem>
                </SelectContent>
              </Select>
              {needsValue && (
                hasOptions ? (
                  <Select value={rule.value} onValueChange={(v) => updateRule(idx, { value: v })}>
                    <SelectTrigger className="h-8 text-xs flex-1"><SelectValue placeholder="opção" /></SelectTrigger>
                    <SelectContent>
                      {optionList.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input value={rule.value} onChange={(e) => updateRule(idx, { value: e.target.value })} placeholder="valor" className="h-8 text-xs flex-1" />
                )
              )}
            </div>
            <div className="flex gap-1.5 items-center">
              <span className="text-xs text-muted-foreground">então</span>
              <Select value={rule.action} onValueChange={(v) => updateRule(idx, { action: v })}>
                <SelectTrigger className="h-8 text-xs w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="jump_to">pular para…</SelectItem>
                  <SelectItem value="skip">pular próxima</SelectItem>
                  <SelectItem value="end">finalizar formulário</SelectItem>
                </SelectContent>
              </Select>
              {rule.action === "jump_to" && (
                <Select value={rule.targetFieldId} onValueChange={(v) => updateRule(idx, { targetFieldId: v })}>
                  <SelectTrigger className="h-8 text-xs flex-1"><SelectValue placeholder="campo destino" /></SelectTrigger>
                  <SelectContent>
                    {targets.map((t) => <SelectItem key={t.id} value={t.id}>{(t.label || "(sem título)").slice(0, 40)}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </div>
          </Card>
        );
      })}
      <Button variant="outline" size="sm" onClick={addRule} className="w-full"><Plus className="h-3.5 w-3.5 mr-1" />Adicionar regra</Button>
    </div>
  );
};

const ShareTab = ({ form }: { form: any }) => {
  const url = `${window.location.origin}/f/${form.slug}`;
  const embed = `<iframe src="${window.location.origin}/embed/${form.slug}" width="100%" height="600" frameborder="0" style="border:0;border-radius:12px"></iframe>`;
  const copy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copiado`);
  };
  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <h2 className="font-display text-3xl">Compartilhar formulário</h2>
        {form.status !== "published" && (
          <Card className="p-4 bg-amber-50 border-amber-200">
            <p className="text-sm text-amber-900">Publique o formulário para que ele fique acessível pelo link.</p>
          </Card>
        )}
        <Card className="p-5">
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">Link público</Label>
          <div className="flex gap-2 mt-2">
            <Input value={url} readOnly className="font-mono text-sm" />
            <Button onClick={() => copy(url, "Link")}>Copiar</Button>
          </div>
          <Button asChild variant="link" className="px-0 mt-2 h-auto"><a href={url} target="_blank">Abrir em nova aba →</a></Button>
        </Card>
        <Card className="p-5">
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">Embed (iframe)</Label>
          <Textarea value={embed} readOnly className="font-mono text-xs mt-2 min-h-[100px]" />
          <Button onClick={() => copy(embed, "Código embed")} className="mt-2">Copiar código</Button>
        </Card>
        <WebhooksSection formId={form.id} />
      </div>
    </div>
  );
};

const WebhooksSection = ({ formId }: { formId: string }) => {
  const [hooks, setHooks] = useState<any[]>([]);
  const [url, setUrl] = useState("");
  const load = async () => {
    const { data } = await supabase.from("webhooks").select("*").eq("form_id", formId).order("created_at");
    setHooks(data || []);
  };
  useEffect(() => { load(); }, [formId]);
  const add = async () => {
    if (!url.trim()) return;
    // 🔒 SEGURANÇA [VULN-10]: validação client-side (UX) — o servidor reforça via CHECK
    let parsed: URL;
    try { parsed = new URL(url); } catch { toast.error("URL inválida"); return; }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      toast.error("Use uma URL http(s) pública"); return;
    }
    const host = parsed.hostname.toLowerCase();
    const blocked = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/i;
    if (blocked.test(host) || /\.(local|internal)$/i.test(host)) {
      toast.error("Hosts privados/locais não são permitidos"); return;
    }
    const { error } = await supabase.from("webhooks").insert({ form_id: formId, url });
    if (error) { toast.error(error.message); return; }
    setUrl(""); load();
  };
  const toggle = async (id: string, active: boolean) => {
    await supabase.from("webhooks").update({ active }).eq("id", id);
    load();
  };
  const remove = async (id: string) => {
    await supabase.from("webhooks").delete().eq("id", id);
    load();
  };
  return (
    <Card className="p-5">
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">Webhooks</Label>
      <p className="text-xs text-muted-foreground mt-1 mb-3">Receba submissões em sistemas externos (Zapier, Make, seu próprio backend).</p>
      <div className="flex gap-2 mb-3">
        <Input placeholder="https://exemplo.com/webhook" value={url} onChange={(e) => setUrl(e.target.value)} />
        <Button onClick={add}>Adicionar</Button>
      </div>
      <div className="space-y-2">
        {hooks.map((h) => (
          <div key={h.id} className="flex items-center gap-2 p-2 rounded-lg border border-border">
            <Switch checked={h.active} onCheckedChange={(v) => toggle(h.id, v)} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-mono truncate">{h.url}</p>
              <p className="text-[10px] text-muted-foreground">Secret: {h.secret.slice(0, 16)}...</p>
            </div>
            <Button variant="ghost" size="icon" onClick={() => remove(h.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
          </div>
        ))}
      </div>
    </Card>
  );
};

const toLocalDateTime = (iso: string) => {
  try {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch { return ""; }
};

const SettingsTab = ({ form, updateForm, onSave, saving }: any) => (
  <div className="flex-1 overflow-y-auto p-8">
    <div className="max-w-2xl mx-auto space-y-6">
      <h2 className="font-display text-3xl">Ajustes do formulário</h2>
      <Card className="p-5 space-y-4">
        <div className="space-y-2">
          <Label>Título</Label>
          <Input value={form.title} onChange={(e) => updateForm({ title: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label>Descrição</Label>
          <Textarea value={form.description || ""} onChange={(e) => updateForm({ description: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label>Mensagem de agradecimento</Label>
          <Input value={form.settings?.thankYouMessage || ""} onChange={(e) => updateForm({ settings: { ...form.settings, thankYouMessage: e.target.value } })} />
        </div>
        <div className="space-y-2">
          <Label>URL de redirecionamento (opcional)</Label>
          <Input placeholder="https://..." value={form.settings?.redirectUrl || ""} onChange={(e) => updateForm({ settings: { ...form.settings, redirectUrl: e.target.value } })} />
        </div>
        <div className="flex items-center justify-between">
          <Label>Mostrar barra de progresso</Label>
          <Switch checked={form.settings?.showProgress !== false} onCheckedChange={(v) => updateForm({ settings: { ...form.settings, showProgress: v } })} />
        </div>
        <div className="flex items-center justify-between">
          <Label>
            Salvar respostas parciais
            <p className="text-[11px] text-muted-foreground font-normal mt-0.5">Restaura o progresso se o respondente fechar a aba.</p>
          </Label>
          <Switch checked={form.settings?.savePartial !== false} onCheckedChange={(v) => updateForm({ settings: { ...form.settings, savePartial: v } })} />
        </div>

        <Separator />
        <div>
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">Experiência</Label>
          <div className="grid grid-cols-2 gap-3 mt-2">
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1 block">Animação entre telas</Label>
              <Select value={form.settings?.animation || "slide"} onValueChange={(val) => updateForm({ settings: { ...form.settings, animation: val } })}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="slide">Deslizar</SelectItem>
                  <SelectItem value="fade">Fade</SelectItem>
                  <SelectItem value="scale">Zoom</SelectItem>
                  <SelectItem value="none">Sem animação</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1 block">Botão de início</Label>
              <Input value={form.settings?.startLabel || ""} placeholder="Começar" onChange={(e) => updateForm({ settings: { ...form.settings, startLabel: e.target.value } })} className="h-9" />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1 block">Botão de avanço</Label>
              <Input value={form.settings?.nextLabel || ""} placeholder="OK" onChange={(e) => updateForm({ settings: { ...form.settings, nextLabel: e.target.value } })} className="h-9" />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground mb-1 block">Botão de envio</Label>
              <Input value={form.settings?.submitLabel || ""} placeholder="Enviar" onChange={(e) => updateForm({ settings: { ...form.settings, submitLabel: e.target.value } })} className="h-9" />
            </div>
          </div>
        </div>

        <Separator />
        <div>
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">Disponibilidade</Label>
          <p className="text-xs text-muted-foreground mt-1 mb-3">Defina quando o formulário deve parar de aceitar respostas.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Limite de respostas</Label>
              <Input type="number" min={0} placeholder="Ilimitado" value={form.settings?.responseLimit ?? ""}
                onChange={(e) => updateForm({ settings: { ...form.settings, responseLimit: e.target.value === "" ? null : Number(e.target.value) } })} />
              <p className="text-[10px] text-muted-foreground">{form.submissions_count || 0} recebida(s) até agora.</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Data de expiração</Label>
              <Input type="datetime-local" value={form.settings?.expiresAt ? toLocalDateTime(form.settings.expiresAt) : ""}
                onChange={(e) => updateForm({ settings: { ...form.settings, expiresAt: e.target.value ? new Date(e.target.value).toISOString() : null } })} />
            </div>
          </div>
        </div>

        <Separator />
        <div>
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">Pontuação (Lead Score)</Label>
          <div className="flex items-center justify-between mt-2">
            <div>
              <Label className="text-sm">Mostrar pontuação ao respondente</Label>
              <p className="text-[11px] text-muted-foreground">Por padrão, o score fica oculto. Ative só se quiser exibir na tela final.</p>
            </div>
            <Switch checked={!!form.settings?.showScoreToRespondent} onCheckedChange={(v) => updateForm({ settings: { ...form.settings, showScoreToRespondent: v } })} />
          </div>
        </div>

        <Separator />
        <div className="space-y-2">
          <Label>Cor primária</Label>
          <ColorPicker
            value={form.theme?.primary || "243 82% 62%"}
            onChange={(v) => updateForm({ theme: { ...form.theme, primary: v } })}
          />
          <p className="text-xs text-muted-foreground">Clique no quadrado para escolher ou digite o código hexadecimal.</p>
        </div>
        <Button onClick={onSave} disabled={saving} className="w-full">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar ajustes"}
        </Button>
      </Card>
    </div>
  </div>
);

export default FormEditor;
