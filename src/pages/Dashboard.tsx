import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, FileText, Users, TrendingUp, ArrowRight } from "lucide-react";

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({ forms: 0, leads: 0, submissions: 0 });
  const [recentLeads, setRecentLeads] = useState<any[]>([]);
  const [recentForms, setRecentForms] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ count: formsCount }, { count: leadsCount }, { data: forms }, { data: leads }] = await Promise.all([
        supabase.from("forms").select("*", { count: "exact", head: true }).eq("owner_id", user.id),
        supabase.from("leads").select("*", { count: "exact", head: true }).eq("owner_id", user.id),
        supabase.from("forms").select("id, title, status, submissions_count, updated_at").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(5),
        supabase.from("leads").select("id, name, email, score, stage, created_at").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(5),
      ]);
      const totalSubs = (forms || []).reduce((acc, f) => acc + (f.submissions_count || 0), 0);
      setStats({ forms: formsCount || 0, leads: leadsCount || 0, submissions: totalSubs });
      setRecentForms(forms || []);
      setRecentLeads(leads || []);
    })();
  }, [user]);

  const firstName = (user?.user_metadata?.full_name || "").split(" ")[0] || "por aí";

  return (
    <AppLayout>
      <Helmet>
        <title>Painel — Marketize Forms</title>
        <meta name="description" content="Resumo de formulários, leads e submissões da sua conta Marketize Forms." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="container max-w-6xl py-8 md:py-12">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
          <div>
            <h1 className="font-display text-4xl md:text-5xl mb-2">Olá, {firstName} 👋</h1>
            <p className="text-muted-foreground">Aqui está um resumo dos seus formulários e leads.</p>
          </div>
          <Button asChild size="lg" className="shadow-glow">
            <Link to="/forms"><Plus className="mr-2 h-4 w-4" /> Novo formulário</Link>
          </Button>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 mb-10">
          {[
            { label: "Formulários", value: stats.forms, icon: FileText },
            { label: "Leads capturados", value: stats.leads, icon: Users },
            { label: "Submissões totais", value: stats.submissions, icon: TrendingUp },
          ].map((s) => (
            <Card key={s.label} className="p-6 shadow-elev-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-muted-foreground">{s.label}</span>
                <s.icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-3xl font-semibold">{s.value}</p>
            </Card>
          ))}
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-base">Formulários recentes</h2>
              <Link to="/forms" className="text-sm text-primary hover:underline flex items-center gap-1">
                Ver todos <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {recentForms.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Você ainda não tem formulários. Crie o primeiro!</p>
            ) : (
              <ul className="space-y-2">
                {recentForms.map((f) => (
                  <li key={f.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors">
                    <div>
                      <p className="font-medium text-sm">{f.title}</p>
                      <p className="text-xs text-muted-foreground capitalize">{f.status} · {f.submissions_count} respostas</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-base">Leads recentes</h2>
              <Link to="/leads" className="text-sm text-primary hover:underline flex items-center gap-1">
                Ver todos <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {recentLeads.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Nenhum lead ainda. Compartilhe um formulário para começar.</p>
            ) : (
              <ul className="space-y-2">
                {recentLeads.map((l) => (
                  <li key={l.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors">
                    <div>
                      <p className="font-medium text-sm">{l.name || l.email || "Sem nome"}</p>
                      <p className="text-xs text-muted-foreground">{l.email}</p>
                    </div>
                    <span className="text-xs font-medium px-2 py-1 rounded-full bg-primary-soft text-primary">{l.score} pts</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </AppLayout>
  );
};

export default Dashboard;
