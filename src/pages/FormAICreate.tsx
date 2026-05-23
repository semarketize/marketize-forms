import { useState, useRef, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  ArrowLeft,
  Sparkles,
  Send,
  Loader2,
  Wand2,
  Trash2,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import {
  GeneratedForm,
  sanitizeGeneratedForm,
  persistGeneratedForm,
} from "@/lib/aiFormSchema";
import { FIELD_LIBRARY } from "@/lib/forms";
import { VoiceDictateButton } from "@/components/form-ai/VoiceDictateButton";

type ChatMsg = { role: "user" | "assistant"; content: string };

const FIELD_LABEL_MAP = Object.fromEntries(FIELD_LIBRARY.map((f) => [f.type, f.label]));

const STARTERS = [
  "Quero qualificar leads de imóveis de alto padrão",
  "Captação para consultoria financeira B2B",
  "Formulário de inscrição para um curso online",
  "Pesquisa de satisfação pós-atendimento",
];

const FormAICreate = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      content:
        "Olá! Me conte qual é o objetivo do seu formulário. Em poucas frases: o que você quer descobrir do lead e para quê?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<GeneratedForm | null>(null);
  const [tweakOpen, setTweakOpen] = useState(false);
  const [tweakText, setTweakText] = useState("");
  const [saving, setSaving] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const callFn = async (body: any) => {
    const { data, error } = await supabase.functions.invoke("generate-form", { body });
    if (error) throw new Error(error.message);
    if ((data as any)?.error) throw new Error((data as any).error);
    return data as any;
  };

  const sendMessage = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    const next: ChatMsg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const data = await callFn({ mode: "brief", messages: next });
      setMessages([...next, { role: "assistant", content: data.reply || "..." }]);
    } catch (e: any) {
      toast.error(e.message || "Erro na conversa");
      setMessages(next);
    } finally {
      setLoading(false);
    }
  };

  const generateForm = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const data = await callFn({ mode: "generate", messages });
      const clean = sanitizeGeneratedForm(data.form);
      setGenerated(clean);
      toast.success("Formulário gerado! Revise antes de salvar.");
    } catch (e: any) {
      toast.error(e.message || "Falha ao gerar");
    } finally {
      setGenerating(false);
    }
  };

  const tweakForm = async () => {
    if (!generated || !tweakText.trim()) return;
    setGenerating(true);
    try {
      const data = await callFn({
        mode: "tweak",
        messages: [],
        currentForm: generated,
        instruction: tweakText.trim(),
      });
      const clean = sanitizeGeneratedForm(data.form);
      setGenerated(clean);
      setTweakText("");
      setTweakOpen(false);
      toast.success("Formulário ajustado!");
    } catch (e: any) {
      toast.error(e.message || "Falha ao ajustar");
    } finally {
      setGenerating(false);
    }
  };

  const removeField = (idx: number) => {
    if (!generated) return;
    setGenerated({ ...generated, fields: generated.fields.filter((_, i) => i !== idx) });
  };

  const save = async () => {
    if (!generated || !user) return;
    setSaving(true);
    try {
      const id = await persistGeneratedForm(user.id, generated);
      toast.success("Formulário criado!");
      navigate(`/forms/${id}/edit`);
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar");
      setSaving(false);
    }
  };

  return (
    <AppLayout>
      <Helmet>
        <title>Criar formulário com IA — Marketize Forms</title>
        <meta name="description" content="Crie formulários com inteligência artificial em segundos." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="container max-w-6xl py-6">
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link to="/forms"><ArrowLeft className="h-4 w-4 mr-2" /> Voltar</Link>
        </Button>

        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-2xl bg-primary-soft flex items-center justify-center">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-3xl">Criar com IA</h1>
            <p className="text-sm text-muted-foreground">
              Conte o objetivo, ajuste o briefing e deixe a IA montar o formulário.
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Chat */}
          <Card className="flex flex-col h-[70vh] overflow-hidden">
            <div className="p-4 border-b">
              <div className="font-semibold text-sm">Briefing</div>
              <div className="text-xs text-muted-foreground">
                Converse até a IA entender. Quando estiver pronto, clique em "Gerar formulário".
              </div>
            </div>
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m, i) => (
                <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <div
                    className={
                      "max-w-[85%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap " +
                      (m.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground")
                    }
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-muted rounded-2xl px-4 py-2 text-sm flex items-center gap-2">
                    <Loader2 className="h-3 w-3 animate-spin" /> Pensando...
                  </div>
                </div>
              )}
              {messages.length <= 1 && (
                <div className="pt-2">
                  <div className="text-xs text-muted-foreground mb-2">Sugestões:</div>
                  <div className="flex flex-wrap gap-2">
                    {STARTERS.map((s) => (
                      <button
                        key={s}
                        onClick={() => sendMessage(s)}
                        className="text-xs px-3 py-1.5 rounded-full border border-border hover:bg-accent transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="p-3 border-t space-y-2">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder="Escreva ou dite sua resposta..."
                    className="min-h-[44px] resize-none pr-12"
                    rows={1}
                  />
                  <VoiceDictateButton
                    onTranscript={(chunk) => setInput((v) => (v ? v.trimEnd() + " " : "") + chunk)}
                    className="absolute right-1.5 bottom-1.5 h-8 w-8"
                  />
                </div>
                <Button onClick={() => sendMessage()} disabled={loading || !input.trim()} size="icon">
                  <Send className="h-4 w-4" />
                </Button>
              </div>
              <Button
                onClick={generateForm}
                disabled={generating || messages.length < 2}
                className="w-full"
                variant="default"
              >
                {generating ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Gerando...</>
                ) : (
                  <><Wand2 className="h-4 w-4 mr-2" /> {generated ? "Regenerar" : "Gerar formulário"}</>
                )}
              </Button>
            </div>
          </Card>

          {/* Preview */}
          <Card className="flex flex-col h-[70vh] overflow-hidden">
            <div className="p-4 border-b flex items-center justify-between">
              <div>
                <div className="font-semibold text-sm">Pré-visualização</div>
                <div className="text-xs text-muted-foreground">
                  {generated ? `${generated.fields.length} campos` : "Aguardando geração"}
                </div>
              </div>
              {generated && (
                <Button size="sm" variant="outline" onClick={() => setTweakOpen((v) => !v)}>
                  <RefreshCw className="h-3 w-3 mr-2" /> Ajustar com IA
                </Button>
              )}
            </div>

            {!generated ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-muted-foreground">
                <Sparkles className="h-10 w-10 mb-3 opacity-40" />
                <p className="text-sm max-w-xs">
                  Converse à esquerda e clique em "Gerar formulário" para ver o resultado aqui.
                </p>
              </div>
            ) : (
              <>
                {tweakOpen && (
                  <div className="p-3 border-b bg-muted/30 space-y-2">
                    <div className="relative">
                      <Textarea
                        value={tweakText}
                        onChange={(e) => setTweakText(e.target.value)}
                        placeholder="Ex: adicione pergunta de orçamento e remova a de profissão"
                        rows={2}
                        className="pr-12"
                      />
                      <VoiceDictateButton
                        onTranscript={(chunk) => setTweakText((v) => (v ? v.trimEnd() + " " : "") + chunk)}
                        className="absolute right-1.5 bottom-1.5 h-8 w-8"
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button size="sm" variant="ghost" onClick={() => setTweakOpen(false)}>
                        Cancelar
                      </Button>
                      <Button size="sm" onClick={tweakForm} disabled={generating || !tweakText.trim()}>
                        {generating ? <Loader2 className="h-3 w-3 mr-2 animate-spin" /> : <Wand2 className="h-3 w-3 mr-2" />}
                        Aplicar ajuste
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  <div>
                    <h2 className="font-display text-xl">{generated.title}</h2>
                    {generated.description && (
                      <p className="text-sm text-muted-foreground mt-1">{generated.description}</p>
                    )}
                  </div>
                  <Separator />
                  {generated.fields.map((f, i) => (
                    <div key={i} className="rounded-xl border border-border p-3 group hover:border-primary/40 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <Badge variant="secondary" className="text-[10px]">
                              {FIELD_LABEL_MAP[f.type] || f.type}
                            </Badge>
                            {f.required && <Badge className="text-[10px]">obrigatório</Badge>}
                            {f.score_weights && Object.keys(f.score_weights).length > 0 && (
                              <Badge variant="outline" className="text-[10px]">
                                pontua até {Math.max(...Object.values(f.score_weights))}
                              </Badge>
                            )}
                          </div>
                          <div className="text-sm font-medium">{f.label}</div>
                          {f.description && (
                            <div className="text-xs text-muted-foreground mt-0.5">{f.description}</div>
                          )}
                          {f.options && f.options.length > 0 && (
                            <ul className="text-xs text-muted-foreground mt-2 space-y-0.5">
                              {f.options.map((o, j) => (
                                <li key={j}>
                                  • {o.label}
                                  {f.score_weights?.[o.value!] != null && (
                                    <span className="ml-2 text-primary">+{f.score_weights[o.value!]}</span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="opacity-0 group-hover:opacity-100 h-7 w-7"
                          onClick={() => removeField(i)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-3 border-t">
                  <Button onClick={save} disabled={saving} className="w-full" size="lg">
                    {saving ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Criando...</>
                    ) : (
                      <><CheckCircle2 className="h-4 w-4 mr-2" /> Criar formulário e editar</>
                    )}
                  </Button>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>
    </AppLayout>
  );
};

export default FormAICreate;
