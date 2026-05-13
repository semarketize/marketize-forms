import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Copy, Trash2, Plus } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  last_used_at: string | null;
  created_at: string;
  revoked_at: string | null;
}

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const Settings = () => {
  const { user } = useAuth();
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [saving, setSaving] = useState(false);

  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [generating, setGenerating] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);

  const baseUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/app-context`;

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      if (data) {
        setFullName(data.full_name || "");
        setCompany(data.company || "");
      }
      loadKeys();
    })();
  }, [user]);

  const loadKeys = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("external_api_keys")
      .select("id, name, key_prefix, last_used_at, created_at, revoked_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setKeys(data || []);
  };

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update({
      full_name: fullName, company,
    }).eq("id", user.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Perfil atualizado!");
  };

  const generateKey = async () => {
    if (!user) return;
    setGenerating(true);
    try {
      const raw = "mktz_" + crypto.randomUUID().replace(/-/g, "");
      const hash = await sha256Hex(raw);
      const { error } = await supabase.from("external_api_keys").insert({
        user_id: user.id,
        key_hash: hash,
        key_prefix: raw.slice(0, 10),
      });
      if (error) throw error;
      setNewKey(raw);
      await loadKeys();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setGenerating(false);
    }
  };

  const revoke = async (id: string) => {
    const { error } = await supabase
      .from("external_api_keys")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Chave revogada");
    loadKeys();
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copiado!");
  };

  return (
    <AppLayout>
      <Helmet>
        <title>Configurações — Marketize Forms</title>
        <meta name="description" content="Gerencie seu perfil, integrações e chaves de API no Marketize Forms." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="container max-w-3xl py-8 md:py-12 space-y-6">
        <div>
          <h1 className="font-display text-4xl mb-2">Configurações</h1>
          <p className="text-muted-foreground">Gerencie seu perfil, integrações e preferências.</p>
        </div>

        <Card className="p-6">
          <h2 className="font-semibold text-base mb-4">Perfil</h2>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={user?.email || ""} disabled />
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Nome completo</Label>
              <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="company">Empresa</Label>
              <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} />
            </div>
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar alterações"}
            </Button>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-start justify-between mb-4 gap-4">
            <div>
              <h2 className="font-semibold text-base">Integrações — Marketize</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Gere uma API key para conectar o Forms Pro ao assistente Marketize.
              </p>
            </div>
            <Button onClick={generateKey} disabled={generating} size="sm">
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4" /> Gerar API key</>}
            </Button>
          </div>

          <div className="rounded-md bg-muted/40 p-3 text-sm space-y-1 mb-4">
            <p className="text-muted-foreground">
              Cole essas credenciais em <strong>Marketize → Configurações → Meus apps → Forms Pro</strong>.
            </p>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">URL base:</span>
              <code className="text-xs break-all">{baseUrl}</code>
              <Button size="sm" variant="ghost" onClick={() => copy(baseUrl)} aria-label="Copiar URL base">
                <Copy className="h-3 w-3" aria-hidden="true" />
              </Button>
            </div>
          </div>

          {keys.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma chave gerada ainda.</p>
          ) : (
            <div className="space-y-2">
              {keys.map((k) => (
                <div key={k.id} className="flex items-center justify-between rounded-md border p-3">
                  <div className="text-sm">
                    <div className="font-medium">{k.name} <code className="text-xs text-muted-foreground ml-2">{k.key_prefix}…</code></div>
                    <div className="text-xs text-muted-foreground">
                      Criada {new Date(k.created_at).toLocaleDateString()}
                      {k.last_used_at && ` • Último uso ${new Date(k.last_used_at).toLocaleDateString()}`}
                      {k.revoked_at && " • Revogada"}
                    </div>
                  </div>
                  {!k.revoked_at && (
                    <Button variant="ghost" size="sm" onClick={() => revoke(k.id)}>
                      <Trash2 className="h-4 w-4" /> Revogar
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Dialog open={!!newKey} onOpenChange={(o) => !o && setNewKey(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>API key gerada</DialogTitle>
            <DialogDescription>
              Copie agora — esta chave <strong>não será exibida novamente</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-md border p-3 bg-muted/30">
            <code className="text-sm break-all flex-1">{newKey}</code>
            <Button size="sm" onClick={() => newKey && copy(newKey)}>
              <Copy className="h-4 w-4" /> Copiar
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setNewKey(null)}>Pronto</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
};

export default Settings;
