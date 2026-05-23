import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import { toast } from "sonner";
import { Loader2, ArrowRight } from "lucide-react";

const loginSchema = z.object({
  email: z.string().trim().email("Email inválido").max(255),
  password: z.string().min(6, "Senha precisa ter pelo menos 6 caracteres").max(100),
});

const Auth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const from = (location.state as any)?.from?.pathname || "/dashboard";

  useEffect(() => {
    if (!loading && user) navigate(from, { replace: true });
  }, [user, loading, navigate, from]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = loginSchema.safeParse({ email, password });
    if (!result.success) {
      toast.error(result.error.issues[0].message);
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: result.data.email,
      password: result.data.password,
    });
    setSubmitting(false);
    if (error) {
      console.error("Login error:", error);
      const msg =
        error.message === "Invalid login credentials"
          ? "Email ou senha incorretos"
          : "Não foi possível entrar. Tente novamente.";
      toast.error(msg);
      return;
    }
    toast.success("Bem-vindo de volta!");
  };

  return (
    <div className="min-h-screen bg-gradient-soft flex flex-col">
      <Helmet>
        <title>Entrar — Marketize Forms</title>
        <meta name="description" content="Acesse sua conta Marketize Forms para gerenciar formulários e leads." />
        <link rel="canonical" href="https://marketize-forms.lovable.app/auth" />
        <meta property="og:title" content="Entrar — Marketize Forms" />
        <meta property="og:description" content="Acesse sua conta Marketize Forms." />
        <meta property="og:url" content="https://marketize-forms.lovable.app/auth" />
      </Helmet>
      <header className="container py-6">
        <Link to="/"><Logo /></Link>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md animate-slide-up">
          <div className="text-center mb-8">
            <h1 className="font-display text-4xl mb-2">Bem-vindo de volta</h1>
            <p className="text-muted-foreground">Entre para acessar seus formulários</p>
          </div>

          <Card className="p-6 shadow-elev-lg border-border/60">
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="voce@empresa.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Senha</Label>
                  <Link to="/reset-password" className="text-xs text-primary hover:underline">
                    Esqueceu?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting} aria-label={submitting ? "Entrando" : "Entrar"}>
                {submitting ? (
                  <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /><span className="sr-only">Entrando</span></>
                ) : (
                  <>Entrar <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" /></>
                )}
              </Button>
            </form>
          </Card>

          <p className="text-center text-xs text-muted-foreground mt-6">
            Acesso restrito. Apenas usuários autorizados podem entrar.
            <br />
            Precisa de acesso? Entre em contato com o administrador.
          </p>
        </div>
      </main>
    </div>
  );
};

export default Auth;
