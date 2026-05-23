import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { Sparkles, Loader2, Wand2, ArrowLeft } from "lucide-react";
import {
  GeneratedForm,
  GeneratedField,
  sanitizeGeneratedForm,
  formToGeneratedShape,
  replaceFormFields,
} from "@/lib/aiFormSchema";
import { FIELD_LIBRARY } from "@/lib/forms";

const FIELD_LABEL_MAP = Object.fromEntries(FIELD_LIBRARY.map((f) => [f.type, f.label]));

const SUGGESTIONS = [
  "Adicione um campo de orçamento mensal",
  "Torne todos os campos de contato obrigatórios",
  "Remova a tela de boas-vindas",
  "Deixe o tom mais formal",
];

type DiffKind = "added" | "removed" | "kept";
interface DiffRow {
  kind: DiffKind;
  label: string;
  type: string;
}

function diff(prev: GeneratedField[], next: GeneratedField[]): DiffRow[] {
  const prevKeys = new Set(prev.map((f) => `${f.type}::${f.label}`));
  const nextKeys = new Set(next.map((f) => `${f.type}::${f.label}`));
  const rows: DiffRow[] = next.map((f) => ({
    kind: prevKeys.has(`${f.type}::${f.label}`) ? "kept" : "added",
    label: f.label,
    type: f.type,
  }));
  for (const f of prev) {
    if (!nextKeys.has(`${f.type}::${f.label}`)) {
      rows.push({ kind: "removed", label: f.label, type: f.type });
    }
  }
  return rows;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  form: { id: string; title: string; description?: string | null };
  fields: any[];
  onApplied: (newForm: GeneratedForm) => void;
}

export const AITweakDialog = ({ open, onOpenChange, form, fields, onApplied }: Props) => {
  const [instruction, setInstruction] = useState("");
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [proposal, setProposal] = useState<GeneratedForm | null>(null);

  const reset = () => {
    setInstruction("");
    setProposal(null);
    setLoading(false);
    setApplying(false);
  };

  const close = () => {
    if (loading || applying) return;
    reset();
    onOpenChange(false);
  };

  const ask = async () => {
    if (!instruction.trim() || loading) return;
    setLoading(true);
    try {
      const currentForm = formToGeneratedShape(form, fields);
      const { data, error } = await supabase.functions.invoke("generate-form", {
        body: { mode: "tweak", currentForm, instruction: instruction.trim() },
      });
      if (error) throw new Error(error.message);
      if ((data as any)?.error) {
        const msg = (data as any).error;
        if (msg.includes("Limite")) toast.error("Limite de uso temporário. Tente em alguns segundos.");
        else if (msg.includes("Créditos") || msg.includes("internal_error")) toast.error("Não foi possível ajustar agora. Tente novamente.");
        else toast.error(msg);
        return;
      }
      const clean = sanitizeGeneratedForm((data as any).form);
      setProposal(clean);
    } catch (e: any) {
      toast.error(e.message || "Falha ao ajustar com IA");
    } finally {
      setLoading(false);
    }
  };

  const apply = async () => {
    if (!proposal) return;
    setApplying(true);
    try {
      await supabase
        .from("forms")
        .update({ title: proposal.title, description: proposal.description ?? null })
        .eq("id", form.id);
      await replaceFormFields(form.id, proposal.fields);
      toast.success("Ajustes aplicados!");
      onApplied(proposal);
      reset();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || "Erro ao aplicar ajustes");
    } finally {
      setApplying(false);
    }
  };

  const rows = proposal ? diff(formToGeneratedShape(form, fields).fields, proposal.fields) : [];

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? onOpenChange(true) : close())}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Ajustar com IA
          </DialogTitle>
          <DialogDescription>
            {proposal
              ? "Revise as mudanças propostas. Você pode aplicar ou descartar."
              : "Descreva o ajuste em linguagem natural. A IA vai reescrever a estrutura do formulário."}
          </DialogDescription>
        </DialogHeader>

        {!proposal ? (
          <div className="space-y-4">
            <Textarea
              autoFocus
              placeholder="Ex.: Adicione um campo de orçamento entre R$5k e R$50k, torne o telefone obrigatório e remova a tela de boas-vindas."
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              className="min-h-[120px]"
              disabled={loading}
            />
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={loading}
                  onClick={() => setInstruction(s)}
                  className="text-xs px-3 py-1.5 rounded-full bg-muted hover:bg-muted/70 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              A IA reescreve a estrutura inteira. Você verá um preview do que vai mudar antes de aplicar.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Título</p>
              <p className="text-sm font-medium">{proposal.title}</p>
              {proposal.description && (
                <p className="text-xs text-muted-foreground mt-1">{proposal.description}</p>
              )}
            </div>
            <Separator />
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2">
                Campos resultantes ({proposal.fields.length})
              </p>
              <Card className="max-h-[40vh] overflow-y-auto p-2 space-y-1">
                {rows.map((r, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge
                        variant={r.kind === "added" ? "default" : r.kind === "removed" ? "destructive" : "secondary"}
                        className="text-[10px] h-4 shrink-0"
                      >
                        {r.kind === "added" ? "novo" : r.kind === "removed" ? "removido" : "mantido"}
                      </Badge>
                      <span className={r.kind === "removed" ? "line-through text-muted-foreground truncate" : "truncate"}>
                        {r.label}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {FIELD_LABEL_MAP[r.type] || r.type}
                    </span>
                  </div>
                ))}
              </Card>
            </div>
          </div>
        )}

        <DialogFooter>
          {proposal ? (
            <>
              <Button variant="ghost" onClick={() => setProposal(null)} disabled={applying}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
              </Button>
              <Button onClick={apply} disabled={applying}>
                {applying ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Wand2 className="h-4 w-4 mr-1.5" />}
                Aplicar ajustes
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={close} disabled={loading}>
                Cancelar
              </Button>
              <Button onClick={ask} disabled={loading || !instruction.trim()}>
                {loading ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1.5" />}
                Gerar proposta
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
