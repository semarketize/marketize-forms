import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, FileText, ExternalLink, Sparkles, Trash2, BarChart3 } from "lucide-react";
import { toast } from "sonner";

const Forms = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [forms, setForms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingForm, setDeletingForm] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase.from("forms").select("*").eq("owner_id", user.id).order("updated_at", { ascending: false });
    setForms(data || []);
    setLoading(false);
  };

  useEffect(() => { if (user) load(); }, [user]);

  const createForm = async () => {
    if (!user) return;
    const slug = `f-${Math.random().toString(36).slice(2, 10)}`;
    const { data, error } = await supabase.from("forms").insert({
      owner_id: user.id, title: "Formulário sem título", slug,
    }).select().single();
    if (error) { toast.error(error.message); return; }
    toast.success("Formulário criado!");
    navigate(`/forms/${data.id}/edit`);
  };

  const confirmDelete = (form: any) => {
    setDeletingForm(form);
  };

  const deleteForm = async () => {
    if (!deletingForm || !user) return;
    setIsDeleting(true);
    try {
      const formId = deletingForm.id;

      // Excluir respostas de submissões
      const { data: submissions } = await supabase
        .from("form_submissions")
        .select("id")
        .eq("form_id", formId);

      if (submissions && submissions.length > 0) {
        const submissionIds = submissions.map((s) => s.id);
        await supabase.from("submission_answers").delete().in("submission_id", submissionIds);
        await supabase.from("form_submissions").delete().in("id", submissionIds);
      }

      // Excluir leads
      await supabase.from("leads").delete().eq("form_id", formId);

      // Excluir campos do formulário
      await supabase.from("form_fields").delete().eq("form_id", formId);

      // Excluir o formulário
      const { error } = await supabase.from("forms").delete().eq("id", formId).eq("owner_id", user.id);
      if (error) throw error;

      setForms((prev) => prev.filter((f) => f.id !== formId));
      toast.success("Formulário excluído com sucesso");
    } catch (err: any) {
      toast.error(err.message || "Erro ao excluir formulário");
    } finally {
      setIsDeleting(false);
      setDeletingForm(null);
    }
  };

  return (
    <AppLayout>
      <Helmet>
        <title>Meus formulários — Marketize Forms</title>
        <meta name="description" content="Gerencie seus formulários de captação no Marketize Forms." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="container max-w-6xl py-8 md:py-12">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h1 className="font-display text-4xl mb-2">Formulários</h1>
            <p className="text-muted-foreground">Crie e gerencie seus formulários de captação.</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={createForm} size="lg" variant="outline">
              <Plus className="mr-2 h-4 w-4" /> Novo formulário
            </Button>
            <Button asChild size="lg" className="shadow-glow">
              <Link to="/forms/new-ai"><Sparkles className="mr-2 h-4 w-4" /> Criar com IA</Link>
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="text-muted-foreground">Carregando...</p>
        ) : forms.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="h-12 w-12 rounded-2xl bg-primary-soft mx-auto mb-4 flex items-center justify-center">
              <FileText className="h-6 w-6 text-primary" />
            </div>
            <h2 className="font-display text-2xl mb-2">Nenhum formulário ainda</h2>
            <p className="text-muted-foreground mb-6">Crie seu primeiro formulário e comece a capturar leads.</p>
            <div className="flex gap-2 justify-center">
              <Button onClick={createForm} variant="outline"><Plus className="mr-2 h-4 w-4" /> Em branco</Button>
              <Button asChild><Link to="/forms/new-ai"><Sparkles className="mr-2 h-4 w-4" /> Criar com IA</Link></Button>
            </div>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {forms.map((f) => (
              <Card key={f.id} className="p-5 hover:shadow-elev-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <Badge variant={f.status === "published" ? "default" : "secondary"} className="capitalize">
                    {f.status === "published" ? "Publicado" : f.status === "draft" ? "Rascunho" : "Arquivado"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{f.submissions_count} respostas</span>
                </div>
                <h2 className="font-semibold text-base mb-1 truncate">{f.title}</h2>
                <p className="text-xs text-muted-foreground mb-4 truncate">{f.description || "Sem descrição"}</p>
                <div className="flex gap-2">
                  <Button asChild size="sm" variant="outline" className="flex-1">
                    <Link to={`/forms/${f.id}/edit`}>Editar</Link>
                  </Button>
                  <Button asChild size="sm" variant="ghost" title="Analytics">
                    <Link to={`/forms/${f.id}/analytics`} aria-label={`Analytics de ${f.title}`}>
                      <BarChart3 className="h-4 w-4" />
                    </Link>
                  </Button>
                  {f.status === "published" && (
                    <Button asChild size="sm" variant="ghost">
                      <a href={`/f/${f.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a>
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => confirmDelete(f)} className="text-destructive hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <AlertDialog open={!!deletingForm} onOpenChange={(open) => { if (!open) setDeletingForm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir formulário?</AlertDialogTitle>
            <AlertDialogDescription>
              Isso vai apagar permanentemente "{deletingForm?.title}" e todas as suas respostas, leads e configurações. Essa ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={deleteForm} disabled={isDeleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {isDeleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
};

export default Forms;
