import { useEffect, useMemo, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Search, Trash2, Building2, Globe } from "lucide-react";

type Company = {
  id: string;
  name: string;
  domain: string | null;
  website: string | null;
  industry: string | null;
  size: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  created_at: string;
};

const Companies = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", domain: "", website: "", industry: "", size: "", phone: "", city: "", state: "" });

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase.from("companies").select("*").order("created_at", { ascending: false }).limit(500);
    setItems((data as Company[]) || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((c) => [c.name, c.domain, c.industry, c.city].some((v) => (v || "").toLowerCase().includes(q)));
  }, [items, search]);

  const create = async () => {
    if (!user || !form.name.trim()) { toast.error("Informe o nome da empresa"); return; }
    const { error } = await supabase.from("companies").insert({
      owner_id: user.id,
      name: form.name.trim(),
      domain: form.domain || null,
      website: form.website || null,
      industry: form.industry || null,
      size: form.size || null,
      phone: form.phone || null,
      city: form.city || null,
      state: form.state || null,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Empresa criada");
    setOpen(false);
    setForm({ name: "", domain: "", website: "", industry: "", size: "", phone: "", city: "", state: "" });
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Excluir esta empresa? Contatos vinculados continuarão existindo, sem empresa.")) return;
    const { error } = await supabase.from("companies").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Empresa excluída");
    setItems((p) => p.filter((c) => c.id !== id));
  };

  return (
    <AppLayout>
      <Helmet><title>Empresas — Marketize CRM</title></Helmet>
      <div className="p-6 md:p-10 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-3xl md:text-4xl mb-1">Empresas</h1>
            <p className="text-muted-foreground">Contas B2B com seus contatos vinculados.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" />Nova empresa</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Nova empresa</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>Nome *</Label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Domínio</Label><Input placeholder="acme.com" value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} /></div>
                  <div><Label>Site</Label><Input placeholder="https://..." value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Indústria</Label><Input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} /></div>
                  <div>
                    <Label>Porte</Label>
                    <select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })}>
                      <option value="">—</option>
                      <option>1-10</option><option>11-50</option><option>51-200</option><option>201-1000</option><option>1000+</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div><Label>Telefone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                  <div><Label>Cidade</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
                  <div><Label>UF</Label><Input maxLength={2} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })} /></div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                <Button onClick={create}>Criar</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <div className="relative mb-4 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar empresa..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Empresa</TableHead>
                <TableHead>Site</TableHead>
                <TableHead>Indústria</TableHead>
                <TableHead>Porte</TableHead>
                <TableHead>Localização</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">Carregando...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  {items.length === 0 ? "Nenhuma empresa ainda." : "Sem resultados."}
                </TableCell></TableRow>
              ) : filtered.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-md bg-primary-soft text-primary flex items-center justify-center"><Building2 className="h-4 w-4" /></div>
                      <div>
                        <div className="font-medium">{c.name}</div>
                        {c.domain && <div className="text-xs text-muted-foreground">{c.domain}</div>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {c.website ? (
                      <a href={c.website} target="_blank" rel="noreferrer" className="text-sm text-primary inline-flex items-center gap-1.5">
                        <Globe className="h-3 w-3" />Abrir
                      </a>
                    ) : <span className="text-muted-foreground text-sm">—</span>}
                  </TableCell>
                  <TableCell className="text-sm">{c.industry || "—"}</TableCell>
                  <TableCell className="text-sm">{c.size || "—"}</TableCell>
                  <TableCell className="text-sm">{[c.city, c.state].filter(Boolean).join(" / ") || "—"}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" onClick={() => remove(c.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </AppLayout>
  );
};

export default Companies;
