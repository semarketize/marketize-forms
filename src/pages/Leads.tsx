import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users } from "lucide-react";

const stageLabels: Record<string, string> = {
  new: "Novo", contacted: "Contatado", qualified: "Qualificado",
  proposal: "Proposta", won: "Ganho", lost: "Perdido",
};

const Leads = () => {
  const { user } = useAuth();
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase.from("leads").select("*").order("created_at", { ascending: false });
      setLeads(data || []);
      setLoading(false);
    })();
  }, [user]);

  return (
    <AppLayout>
      <div className="container max-w-6xl py-8 md:py-12">
        <div className="mb-8">
          <h1 className="font-display text-4xl mb-2">Leads</h1>
          <p className="text-muted-foreground">CRM de todos os leads capturados pelos seus formulários.</p>
        </div>

        {loading ? (
          <p className="text-muted-foreground">Carregando...</p>
        ) : leads.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="h-12 w-12 rounded-2xl bg-primary-soft mx-auto mb-4 flex items-center justify-center">
              <Users className="h-6 w-6 text-primary" />
            </div>
            <h3 className="font-display text-2xl mb-2">Nenhum lead ainda</h3>
            <p className="text-muted-foreground">Publique um formulário para começar a capturar.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <table className="w-full">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Nome</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Estágio</th>
                  <th className="px-4 py-3">Recebido</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l.id} className="border-t border-border hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium">{l.name || "—"}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{l.email}</td>
                    <td className="px-4 py-3"><Badge variant="secondary">{l.score} pts</Badge></td>
                    <td className="px-4 py-3 text-sm">{stageLabels[l.stage] || l.stage}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{new Date(l.created_at).toLocaleDateString("pt-BR")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </AppLayout>
  );
};

export default Leads;
