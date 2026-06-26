import { useEffect, useMemo, useRef, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Search, Upload, UserPlus, Trash2, Mail, Phone, Building2 } from "lucide-react";

type Contact = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  job_title: string | null;
  source: string | null;
  lifecycle_stage: string | null;
  tags: string[] | null;
  company_id: string | null;
  created_at: string;
};

type Company = { id: string; name: string };

const Contacts = () => {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    whatsapp: "",
    job_title: "",
    company_id: "",
    source: "manual",
    notes: "",
  });

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [c, co] = await Promise.all([
      supabase.from("contacts").select("*").order("created_at", { ascending: false }).limit(500),
      supabase.from("companies").select("id,name").order("name").limit(500),
    ]);
    setContacts((c.data as Contact[]) || []);
    setCompanies((co.data as Company[]) || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter((c) =>
      [c.full_name, c.email, c.phone, c.job_title].some((v) => (v || "").toLowerCase().includes(q))
    );
  }, [contacts, search]);

  const companyName = (id: string | null) => companies.find((c) => c.id === id)?.name || "—";

  const create = async () => {
    if (!user) return;
    if (!form.full_name && !form.email && !form.phone) {
      toast.error("Informe ao menos nome, e-mail ou telefone");
      return;
    }
    const payload = {
      owner_id: user.id,
      full_name: form.full_name || null,
      email: form.email || null,
      phone: form.phone || null,
      whatsapp: form.whatsapp || null,
      job_title: form.job_title || null,
      company_id: form.company_id || null,
      source: form.source || "manual",
      custom_fields: form.notes ? { notes: form.notes } : {},
    };
    const { error } = await supabase.from("contacts").insert(payload);
    if (error) { toast.error(error.message); return; }
    toast.success("Contato criado");
    setOpen(false);
    setForm({ full_name: "", email: "", phone: "", whatsapp: "", job_title: "", company_id: "", source: "manual", notes: "" });
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Excluir este contato?")) return;
    const { error } = await supabase.from("contacts").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Contato excluído");
    setContacts((p) => p.filter((c) => c.id !== id));
  };

  const importCsv = async (file: File) => {
    if (!user) return;
    setImporting(true);
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw new Error("CSV vazio");
      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/"/g, ""));
      const idx = (name: string) => headers.indexOf(name);
      const iName = idx("name") >= 0 ? idx("name") : idx("nome") >= 0 ? idx("nome") : idx("full_name");
      const iEmail = idx("email") >= 0 ? idx("email") : idx("e-mail");
      const iPhone = idx("phone") >= 0 ? idx("phone") : idx("telefone") >= 0 ? idx("telefone") : idx("celular");
      const iJob = idx("job_title") >= 0 ? idx("job_title") : idx("cargo");
      const iCompany = idx("company") >= 0 ? idx("company") : idx("empresa");

      const rows = lines.slice(1).map((line) => {
        // simple CSV split (no quoted commas) — good enough for v1
        const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
        return {
          owner_id: user.id,
          full_name: iName >= 0 ? cols[iName] || null : null,
          email: iEmail >= 0 ? cols[iEmail] || null : null,
          phone: iPhone >= 0 ? cols[iPhone] || null : null,
          job_title: iJob >= 0 ? cols[iJob] || null : null,
          source: "import",
          custom_fields: iCompany >= 0 && cols[iCompany] ? { company_name: cols[iCompany] } : {},
        };
      }).filter((r) => r.full_name || r.email || r.phone);

      if (!rows.length) throw new Error("Nenhuma linha válida encontrada");

      const { error } = await supabase.from("contacts").insert(rows);
      if (error) throw error;
      toast.success(`${rows.length} contatos importados`);
      load();
    } catch (e: any) {
      toast.error(e.message || "Falha ao importar");
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <AppLayout>
      <Helmet><title>Contatos — Marketize CRM</title></Helmet>
      <div className="p-6 md:p-10 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-3xl md:text-4xl mb-1">Contatos</h1>
            <p className="text-muted-foreground">Sua base de pessoas — leads, clientes e prospects.</p>
          </div>
          <div className="flex gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])}
            />
            <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={importing}>
              <Upload className="h-4 w-4 mr-2" />
              {importing ? "Importando..." : "Importar CSV"}
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="h-4 w-4 mr-2" />Novo contato</Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>Novo contato</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div>
                    <Label>Nome completo</Label>
                    <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>E-mail</Label>
                      <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    </div>
                    <div>
                      <Label>Telefone</Label>
                      <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>WhatsApp</Label>
                      <Input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
                    </div>
                    <div>
                      <Label>Cargo</Label>
                      <Input value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <Label>Empresa</Label>
                    <select
                      className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                      value={form.company_id}
                      onChange={(e) => setForm({ ...form, company_id: e.target.value })}
                    >
                      <option value="">— Sem empresa —</option>
                      {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <Label>Notas</Label>
                    <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                  <Button onClick={create}><UserPlus className="h-4 w-4 mr-2" />Criar</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <div className="relative mb-4 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por nome, e-mail, telefone..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Contato</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead>Origem</TableHead>
                <TableHead>Tags</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">Carregando...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  {contacts.length === 0 ? "Nenhum contato ainda. Crie o primeiro ou importe um CSV." : "Nenhum resultado para a busca."}
                </TableCell></TableRow>
              ) : filtered.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <div className="font-medium">{c.full_name || "—"}</div>
                    {c.job_title && <div className="text-xs text-muted-foreground">{c.job_title}</div>}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1 text-sm">
                      {c.email && <div className="flex items-center gap-1.5 text-muted-foreground"><Mail className="h-3 w-3" />{c.email}</div>}
                      {c.phone && <div className="flex items-center gap-1.5 text-muted-foreground"><Phone className="h-3 w-3" />{c.phone}</div>}
                    </div>
                  </TableCell>
                  <TableCell>
                    {c.company_id ? (
                      <span className="inline-flex items-center gap-1.5 text-sm"><Building2 className="h-3 w-3 text-muted-foreground" />{companyName(c.company_id)}</span>
                    ) : <span className="text-muted-foreground text-sm">—</span>}
                  </TableCell>
                  <TableCell><Badge variant="outline" className="capitalize">{c.source || "manual"}</Badge></TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {(c.tags || []).map((t) => <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>)}
                    </div>
                  </TableCell>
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

        <p className="text-xs text-muted-foreground mt-3">
          CSV aceito: cabeçalhos <code>name, email, phone, job_title, company</code> (ou em português: <code>nome, email, telefone, cargo, empresa</code>).
        </p>
      </div>
    </AppLayout>
  );
};

export default Contacts;
