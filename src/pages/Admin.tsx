import { useEffect, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Plus, Trash2, KeyRound, Shield } from "lucide-react";

type AdminUser = {
  id: string;
  email: string;
  full_name: string | null;
  company: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  roles: string[];
};

const Admin = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [openCreate, setOpenCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // create form
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");

  // reset password dialog
  const [resetUser, setResetUser] = useState<AdminUser | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("admin-users", { method: "GET" });
    if (error) {
      toast.error("Erro ao carregar usuários");
    } else {
      setUsers((data as any)?.users ?? []);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || password.length < 8) {
      toast.error("Email obrigatório e senha com pelo menos 8 caracteres");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.functions.invoke("admin-users", {
      method: "POST",
      body: { email, password, full_name: fullName, role },
    });
    setSubmitting(false);
    if (error) {
      toast.error("Erro ao criar usuário");
      return;
    }
    toast.success("Usuário criado");
    setOpenCreate(false);
    setEmail(""); setPassword(""); setFullName(""); setRole("member");
    load();
  };

  const handleChangeRole = async (u: AdminUser, newRole: string) => {
    const { error } = await supabase.functions.invoke(`admin-users/${u.id}`, {
      method: "PATCH",
      body: { role: newRole },
    });
    if (error) toast.error("Erro ao alterar papel");
    else { toast.success("Papel atualizado"); load(); }
  };

  const handleDelete = async (u: AdminUser) => {
    const { error } = await supabase.functions.invoke(`admin-users/${u.id}`, {
      method: "DELETE",
    });
    if (error) toast.error("Erro ao excluir usuário");
    else { toast.success("Usuário excluído"); load(); }
  };

  const handleResetPassword = async () => {
    if (!resetUser || newPassword.length < 8) {
      toast.error("Senha precisa de pelo menos 8 caracteres");
      return;
    }
    const { error } = await supabase.functions.invoke(`admin-users/${resetUser.id}`, {
      method: "PATCH",
      body: { password: newPassword },
    });
    if (error) toast.error("Erro ao redefinir senha");
    else {
      toast.success("Senha atualizada");
      setResetUser(null);
      setNewPassword("");
    }
  };

  const primaryRole = (u: AdminUser) =>
    u.roles.includes("super_admin") ? "super_admin"
    : u.roles.includes("admin") ? "admin" : "member";

  return (
    <AppLayout>
      <div className="container py-8 max-w-6xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display text-3xl mb-1 flex items-center gap-2">
              <Shield className="h-7 w-7 text-primary" />
              Painel de Administração
            </h1>
            <p className="text-muted-foreground">Gerencie quem tem acesso à plataforma.</p>
          </div>
          <Dialog open={openCreate} onOpenChange={setOpenCreate}>
            <DialogTrigger asChild>
              <Button><Plus className="mr-2 h-4 w-4" /> Novo usuário</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Adicionar novo usuário</DialogTitle>
                <DialogDescription>
                  O usuário será criado já confirmado e poderá fazer login imediatamente.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-2">
                  <Label>Nome completo</Label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label>Senha temporária</Label>
                  <Input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
                </div>
                <div className="space-y-2">
                  <Label>Papel</Label>
                  <Select value={role} onValueChange={(v) => setRole(v as any)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member">Membro</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Criar usuário"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          {loading ? (
            <div className="p-12 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Criado em</TableHead>
                  <TableHead>Último login</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => {
                  const r = primaryRole(u);
                  const isSuper = r === "super_admin";
                  return (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="font-medium">{u.full_name || "—"}</div>
                        <div className="text-xs text-muted-foreground">{u.email}</div>
                      </TableCell>
                      <TableCell>
                        {isSuper ? (
                          <Badge className="bg-primary">Super Admin</Badge>
                        ) : (
                          <Select value={r} onValueChange={(v) => handleChangeRole(u, v)}>
                            <SelectTrigger className="w-32 h-8"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="member">Membro</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(u.created_at).toLocaleDateString("pt-BR")}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString("pt-BR") : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost" size="sm"
                          onClick={() => { setResetUser(u); setNewPassword(""); }}
                          disabled={isSuper}
                          title="Redefinir senha"
                        >
                          <KeyRound className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm" disabled={isSuper}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Excluir usuário?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Esta ação removerá permanentemente {u.email} e todos os dados associados.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDelete(u)}>
                                Excluir
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Card>

        <Dialog open={!!resetUser} onOpenChange={(o) => !o && setResetUser(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Redefinir senha</DialogTitle>
              <DialogDescription>
                Defina uma nova senha temporária para {resetUser?.email}.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label>Nova senha</Label>
              <Input
                type="password" autoComplete="new-password" value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)} minLength={8}
              />
            </div>
            <DialogFooter>
              <Button onClick={handleResetPassword}>Atualizar senha</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
};

export default Admin;
