import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { VoiceDictateButton } from "@/components/form-ai/VoiceDictateButton";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Sparkles,
  Loader2,
  Wand2,
  Check,
  X,
  Plus,
  Minus,
  Pencil,
  ChevronDown,
  ChevronRight,
  Send,
  RotateCcw,
} from "lucide-react";
import {
  GeneratedForm,
  GeneratedField,
  sanitizeGeneratedForm,
  formToGeneratedShape,
  replaceFormFields,
} from "@/lib/aiFormSchema";
import { FIELD_LIBRARY } from "@/lib/forms";
import { cn } from "@/lib/utils";

const FIELD_LABEL_MAP = Object.fromEntries(FIELD_LIBRARY.map((f) => [f.type, f.label]));

const SUGGESTIONS_FORM = [
  "Adicione um campo de orçamento mensal",
  "Torne todos os campos de contato obrigatórios",
  "Deixe o tom mais formal",
  "Remova a tela de boas-vindas",
];

const SUGGESTIONS_FIELD = [
  "Reescreva a pergunta mais clara",
  "Adicione mais opções de resposta",
  "Torne este campo opcional",
  "Mude para múltipla escolha",
];

type ChangeKind = "added" | "removed" | "modified" | "title" | "description";

interface Change {
  id: string; // stable key
  kind: ChangeKind;
  label: string;
  detail?: string;
  type?: string;
  // patch data for apply
  prevField?: GeneratedField;
  nextField?: GeneratedField;
  prevTitle?: string;
  nextTitle?: string;
  prevDescription?: string;
  nextDescription?: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

function computeChanges(prev: GeneratedForm, next: GeneratedForm): Change[] {
  const changes: Change[] = [];
  if ((prev.title || "") !== (next.title || "")) {
    changes.push({
      id: "title",
      kind: "title",
      label: "Título do formulário",
      detail: `"${prev.title}" → "${next.title}"`,
      prevTitle: prev.title,
      nextTitle: next.title,
    });
  }
  if ((prev.description || "") !== (next.description || "")) {
    changes.push({
      id: "description",
      kind: "description",
      label: "Descrição do formulário",
      detail: next.description || "(removida)",
      prevDescription: prev.description,
      nextDescription: next.description,
    });
  }

  // Match by label+type to detect adds/removes/mods
  const prevKey = (f: GeneratedField) => `${f.type}::${f.label}`;
  const prevMap = new Map(prev.fields.map((f) => [prevKey(f), f]));
  const nextLabels = new Set(next.fields.map(prevKey));

  next.fields.forEach((f, idx) => {
    const key = prevKey(f);
    if (!prevMap.has(key)) {
      // Try fuzzy match by position+type
      const prevAt = prev.fields[idx];
      if (prevAt && prevAt.type === f.type && prevAt.label !== f.label) {
        changes.push({
          id: `mod-${idx}`,
          kind: "modified",
          label: f.label,
          detail: `Antes: "${prevAt.label}"`,
          type: f.type,
          prevField: prevAt,
          nextField: f,
        });
      } else {
        changes.push({
          id: `add-${idx}-${key}`,
          kind: "added",
          label: f.label,
          type: f.type,
          nextField: f,
        });
      }
    }
  });

  prev.fields.forEach((f, idx) => {
    const key = prevKey(f);
    if (!nextLabels.has(key)) {
      // skip if already represented as a modified match
      const matchedAsMod = changes.some(
        (c) => c.kind === "modified" && c.prevField && prevKey(c.prevField) === key
      );
      if (!matchedAsMod) {
        changes.push({
          id: `rem-${idx}-${key}`,
          kind: "removed",
          label: f.label,
          type: f.type,
          prevField: f,
        });
      }
    }
  });

  return changes;
}

/** Build the final form to apply, respecting rejected changes. */
function applyChanges(
  prev: GeneratedForm,
  proposal: GeneratedForm,
  rejectedIds: Set<string>,
  changes: Change[]
): GeneratedForm {
  let title = proposal.title;
  let description = proposal.description;

  for (const c of changes) {
    if (!rejectedIds.has(c.id)) continue;
    if (c.kind === "title") title = c.prevTitle ?? prev.title;
    if (c.kind === "description") description = c.prevDescription ?? prev.description;
  }

  // Build fields: start from proposal, then for each rejected change revert it
  let fields: GeneratedField[] = [...proposal.fields];

  for (const c of changes) {
    if (!rejectedIds.has(c.id)) continue;
    if (c.kind === "added" && c.nextField) {
      fields = fields.filter(
        (f) => !(f.type === c.nextField!.type && f.label === c.nextField!.label)
      );
    } else if (c.kind === "removed" && c.prevField) {
      // Re-insert at original position (approximate: at end)
      const origIdx = prev.fields.findIndex(
        (f) => f.type === c.prevField!.type && f.label === c.prevField!.label
      );
      const insertAt = Math.min(origIdx, fields.length);
      fields.splice(insertAt >= 0 ? insertAt : fields.length, 0, c.prevField);
    } else if (c.kind === "modified" && c.prevField && c.nextField) {
      fields = fields.map((f) =>
        f.type === c.nextField!.type && f.label === c.nextField!.label ? c.prevField! : f
      );
    }
  }

  return { title, description, fields };
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  form: { id: string; title: string; description?: string | null };
  fields: any[];
  onApplied: (newForm: GeneratedForm) => void;
  initialTargetFieldId?: string | null;
}

export const AITweakDialog = ({
  open,
  onOpenChange,
  form,
  fields,
  onApplied,
  initialTargetFieldId,
}: Props) => {
  const [scope, setScope] = useState<"form" | "field">("form");
  const [targetFieldId, setTargetFieldId] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [proposal, setProposal] = useState<GeneratedForm | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [rejectedIds, setRejectedIds] = useState<Set<string>>(new Set());
  const [showKept, setShowKept] = useState(false);

  const chatBottomRef = useRef<HTMLDivElement>(null);

  const currentSnapshot = useMemo(() => formToGeneratedShape(form, fields), [form, fields]);

  useEffect(() => {
    if (open) {
      if (initialTargetFieldId) {
        setScope("field");
        setTargetFieldId(initialTargetFieldId);
      }
    }
  }, [open, initialTargetFieldId]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat.length, proposal]);

  const reset = () => {
    setInstruction("");
    setProposal(null);
    setChat([]);
    setRejectedIds(new Set());
    setLoading(false);
    setApplying(false);
    setScope("form");
    setTargetFieldId(null);
    setShowKept(false);
  };

  const close = () => {
    if (loading || applying) return;
    reset();
    onOpenChange(false);
  };

  const targetField = useMemo(
    () => fields.find((f) => f.id === targetFieldId) || null,
    [fields, targetFieldId]
  );

  const changes = useMemo(
    () => (proposal ? computeChanges(currentSnapshot, proposal) : []),
    [proposal, currentSnapshot]
  );

  const keptCount = proposal
    ? proposal.fields.length - changes.filter((c) => c.kind === "added" || c.kind === "modified").length
    : 0;

  const callAI = async (text: string, isRefine: boolean) => {
    if (!text.trim() || loading) return;
    setLoading(true);
    const userMsg: ChatMessage = { role: "user", content: text.trim() };
    setChat((c) => [...c, userMsg]);
    setInstruction("");

    try {
      const rejected = changes
        .filter((c) => rejectedIds.has(c.id))
        .map((c) => `${c.kind}: ${c.label}${c.detail ? ` — ${c.detail}` : ""}`);

      const { data, error } = await supabase.functions.invoke("generate-form", {
        body: {
          mode: "tweak",
          currentForm: currentSnapshot,
          instruction: text.trim(),
          scope,
          targetFieldLabel: scope === "field" ? targetField?.label : undefined,
          previousProposal: isRefine ? proposal : undefined,
          conversationHistory: isRefine ? chat : undefined,
          rejectedChanges: isRefine ? rejected : undefined,
        },
      });
      if (error) throw new Error(error.message);
      if ((data as any)?.error) {
        const msg = (data as any).error;
        if (msg.includes("Limite")) toast.error("Limite de uso temporário. Tente em alguns segundos.");
        else if (msg.includes("Créditos") || msg.includes("internal_error"))
          toast.error("Não foi possível ajustar agora. Tente novamente.");
        else toast.error(msg);
        setChat((c) => c.slice(0, -1)); // remove failed user msg
        return;
      }
      const raw = (data as any).form;
      const clean = sanitizeGeneratedForm(raw);
      const summary: string =
        raw?.summary?.trim() || "Pronto! Revise as mudanças propostas ou peça refinamentos.";
      setProposal(clean);
      setRejectedIds(new Set());
      setChat((c) => [...c, { role: "assistant", content: summary }]);
    } catch (e: any) {
      toast.error(e.message || "Falha ao ajustar com IA");
      setChat((c) => c.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };

  const apply = async () => {
    if (!proposal) return;
    setApplying(true);
    try {
      const final = applyChanges(currentSnapshot, proposal, rejectedIds, changes);
      await supabase
        .from("forms")
        .update({ title: final.title, description: final.description ?? null })
        .eq("id", form.id);
      await replaceFormFields(form.id, final.fields);
      toast.success("Ajustes aplicados!");
      onApplied(final);
      reset();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || "Erro ao aplicar ajustes");
    } finally {
      setApplying(false);
    }
  };

  const toggleReject = (id: string) => {
    setRejectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const suggestions = scope === "field" ? SUGGESTIONS_FIELD : SUGGESTIONS_FORM;
  const acceptedChanges = changes.filter((c) => !rejectedIds.has(c.id));

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? onOpenChange(true) : close())}>
      <DialogContent className="max-w-3xl p-0 gap-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle className="flex items-center gap-2 text-base">
            <div className="h-7 w-7 rounded-md bg-primary/10 flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-primary" />
            </div>
            Ajustar com IA
          </DialogTitle>

          {/* Scope selector */}
          <div className="flex items-center gap-2 pt-3">
            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setScope("form");
                  setTargetFieldId(null);
                }}
                className={cn(
                  "text-xs px-3 py-1.5 rounded-md transition-colors",
                  scope === "form"
                    ? "bg-background shadow-sm font-medium"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Formulário todo
              </button>
              <button
                type="button"
                onClick={() => setScope("field")}
                className={cn(
                  "text-xs px-3 py-1.5 rounded-md transition-colors",
                  scope === "field"
                    ? "bg-background shadow-sm font-medium"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Campo específico
              </button>
            </div>
            {scope === "field" && (
              <Select
                value={targetFieldId ?? ""}
                onValueChange={(v) => setTargetFieldId(v)}
              >
                <SelectTrigger className="h-8 text-xs flex-1 max-w-[280px]">
                  <SelectValue placeholder="Escolha o campo a alterar..." />
                </SelectTrigger>
                <SelectContent>
                  {fields.map((f, i) => (
                    <SelectItem key={f.id} value={f.id} className="text-xs">
                      <span className="text-muted-foreground mr-2">#{i + 1}</span>
                      {f.label || "(sem título)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="px-6 py-4 max-h-[60vh] overflow-y-auto space-y-4">
          {/* Chat history */}
          {chat.length > 0 && (
            <div className="space-y-2">
              {chat.map((m, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex gap-2",
                    m.role === "user" ? "justify-end" : "justify-start"
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[80%] rounded-2xl px-3 py-2 text-sm",
                      m.role === "user"
                        ? "bg-primary text-primary-foreground rounded-br-sm"
                        : "bg-muted rounded-bl-sm"
                    )}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-muted rounded-2xl rounded-bl-sm px-3 py-2 text-sm flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Pensando...
                  </div>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>
          )}

          {/* Empty state */}
          {!proposal && chat.length === 0 && (
            <div className="text-center py-6 space-y-1">
              <p className="text-sm font-medium">O que você quer ajustar?</p>
              <p className="text-xs text-muted-foreground">
                {scope === "field"
                  ? "A IA vai alterar apenas o campo selecionado."
                  : "Descreva em linguagem natural. Você pode refinar depois conversando."}
              </p>
            </div>
          )}

          {/* Proposal preview */}
          {proposal && (
            <div className="rounded-lg border bg-card overflow-hidden">
              <div className="px-3 py-2 bg-muted/40 border-b flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Proposta da IA
                </span>
                <span className="text-xs text-muted-foreground">
                  {acceptedChanges.length} de {changes.length} mudanças aceitas
                </span>
              </div>

              <div className="p-2 space-y-1">
                {changes.length === 0 && (
                  <p className="text-xs text-muted-foreground p-3 text-center">
                    Nenhuma diferença detectada.
                  </p>
                )}

                {changes.map((c) => {
                  const rejected = rejectedIds.has(c.id);
                  const tone =
                    c.kind === "added"
                      ? "bg-emerald-500/5 border-emerald-500/20"
                      : c.kind === "removed"
                      ? "bg-destructive/5 border-destructive/20"
                      : c.kind === "modified"
                      ? "bg-amber-500/5 border-amber-500/20"
                      : "bg-primary/5 border-primary/20";
                  const Icon =
                    c.kind === "added"
                      ? Plus
                      : c.kind === "removed"
                      ? Minus
                      : c.kind === "modified"
                      ? Pencil
                      : Sparkles;
                  const iconColor =
                    c.kind === "added"
                      ? "text-emerald-600"
                      : c.kind === "removed"
                      ? "text-destructive"
                      : c.kind === "modified"
                      ? "text-amber-600"
                      : "text-primary";

                  return (
                    <div
                      key={c.id}
                      className={cn(
                        "flex items-center gap-2 px-3 py-2 rounded-md border transition-opacity",
                        tone,
                        rejected && "opacity-40"
                      )}
                    >
                      <Icon className={cn("h-3.5 w-3.5 shrink-0", iconColor)} />
                      <div className="flex-1 min-w-0">
                        <div
                          className={cn(
                            "text-sm truncate",
                            rejected && "line-through",
                            c.kind === "removed" && "line-through"
                          )}
                        >
                          {c.label}
                        </div>
                        {c.detail && (
                          <div className="text-[11px] text-muted-foreground truncate">
                            {c.detail}
                          </div>
                        )}
                      </div>
                      {c.type && (
                        <Badge variant="secondary" className="text-[10px] h-4 shrink-0">
                          {FIELD_LABEL_MAP[c.type] || c.type}
                        </Badge>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleReject(c.id)}
                        className={cn(
                          "h-6 w-6 rounded inline-flex items-center justify-center transition-colors",
                          rejected
                            ? "bg-muted hover:bg-muted/80 text-muted-foreground"
                            : "hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                        )}
                        title={rejected ? "Restaurar mudança" : "Descartar esta mudança"}
                      >
                        {rejected ? <RotateCcw className="h-3 w-3" /> : <X className="h-3 w-3" />}
                      </button>
                    </div>
                  );
                })}

                {/* Kept fields collapsible */}
                {keptCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowKept((s) => !s)}
                    className="w-full flex items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showKept ? (
                      <ChevronDown className="h-3 w-3" />
                    ) : (
                      <ChevronRight className="h-3 w-3" />
                    )}
                    {keptCount} {keptCount === 1 ? "campo mantido" : "campos mantidos"}
                  </button>
                )}
                {showKept && (
                  <div className="px-3 pb-2 space-y-0.5">
                    {proposal.fields
                      .filter(
                        (f) =>
                          !changes.some(
                            (c) =>
                              (c.kind === "added" || c.kind === "modified") &&
                              c.nextField?.label === f.label &&
                              c.nextField?.type === f.type
                          )
                      )
                      .map((f, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between text-xs text-muted-foreground py-1"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <Check className="h-3 w-3 text-emerald-600 shrink-0" />
                            {f.label}
                          </span>
                          <span className="text-[10px] shrink-0">
                            {FIELD_LABEL_MAP[f.type] || f.type}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Suggestions (only before first proposal) */}
          {!proposal && (
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={loading}
                  onClick={() => setInstruction(s)}
                  className="text-xs px-2.5 py-1 rounded-full bg-muted hover:bg-muted/70 transition-colors text-muted-foreground hover:text-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer: input + actions */}
        <div className="border-t bg-muted/20 p-3 space-y-2">
          <div className="flex gap-2 items-end">
            <div className="relative flex-1">
              <Textarea
                autoFocus
                placeholder={
                  proposal
                    ? "Refine: ex. 'tire o campo de orçamento e mantenha o resto'..."
                    : scope === "field"
                    ? "Como quer ajustar este campo?"
                    : "Descreva o ajuste..."
                }
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    callAI(instruction, !!proposal);
                  }
                }}
                className="min-h-[44px] max-h-[120px] text-sm resize-none pr-12"
                disabled={loading || applying || (scope === "field" && !targetFieldId)}
              />
              <VoiceDictateButton
                onTranscript={(chunk) => setInstruction((v) => (v ? v.trimEnd() + " " : "") + chunk)}
                disabled={loading || applying || (scope === "field" && !targetFieldId)}
                className="absolute right-1.5 bottom-1.5 h-8 w-8"
              />
            </div>
            <Button
              onClick={() => callAI(instruction, !!proposal)}
              disabled={
                loading ||
                applying ||
                !instruction.trim() ||
                (scope === "field" && !targetFieldId)
              }
              size="icon"
              className="h-11 w-11 shrink-0"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-muted-foreground">
              {scope === "field" && !targetFieldId
                ? "Escolha um campo acima para continuar."
                : proposal
                ? "Descarte mudanças com ✕ ou peça refinamento acima."
                : "⌘/Ctrl + Enter para enviar."}
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={close} disabled={loading || applying}>
                Cancelar
              </Button>
              {proposal && (
                <Button onClick={apply} disabled={applying || acceptedChanges.length === 0} size="sm">
                  {applying ? (
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                  )}
                  Aplicar {acceptedChanges.length > 0 && `(${acceptedChanges.length})`}
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
