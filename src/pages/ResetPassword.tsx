import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const ResetPassword = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"request" | "update">("request");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes("type=recovery")) setMode("update");
  }, []);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = z.string().trim().email("Email inválido").safeParse(email);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setSubmitting(true);
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setSubmitting(false);
    if (error) { console.error("Reset request error:", error); toast.error("Não foi possível enviar o link. Tente novamente."); return; }
    toast.success("Verifique seu email para o link de recuperação");
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = z.string().min(6, "Mínimo 6 caracteres").max(100).safeParse(password);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password: parsed.data });
    setSubmitting(false);
    if (error) { console.error("Password update error:", error); toast.error("Não foi possível atualizar a senha. Tente novamente."); return; }
    toast.success("Senha atualizada!");
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-gradient-soft flex flex-col">
      <Helmet>
        <title>{mode === "request" ? "Recuperar senha" : "Definir nova senha"} — Marketize Forms</title>
        <meta name="description" content="Recupere o acesso à sua conta Marketize Forms." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <header className="container py-6"><Link to="/"><Logo /></Link></header>
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md animate-slide-up">
          <h1 className="font-display text-4xl text-center mb-2">
            {mode === "request" ? "Recuperar senha" : "Nova senha"}
          </h1>
          <p className="text-center text-muted-foreground mb-8">
            {mode === "request" ? "Enviaremos um link para seu email" : "Defina sua nova senha"}
          </p>
          <Card className="p-6 shadow-elev-lg">
            {mode === "request" ? (
              <form onSubmit={handleRequest} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full" disabled={submitting} aria-label={submitting ? "Enviando link" : "Enviar link"}>
                  {submitting ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /><span className="sr-only">Enviando link</span></> : "Enviar link"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleUpdate} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password">Nova senha</Label>
                  <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
                </div>
                <Button type="submit" className="w-full" disabled={submitting} aria-label={submitting ? "Atualizando senha" : "Atualizar senha"}>
                  {submitting ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /><span className="sr-only">Atualizando senha</span></> : "Atualizar senha"}
                </Button>
              </form>
            )}
            <div className="text-center mt-4">
              <Link to="/auth" className="text-sm text-muted-foreground hover:text-foreground">Voltar para login</Link>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default ResetPassword;
