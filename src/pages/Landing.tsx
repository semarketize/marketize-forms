import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { ArrowRight, Sparkles, Layers, Users, Zap, BarChart3, Kanban, MessageCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

const Landing = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Marketize CRM — CRM completo com formulários, WhatsApp e automações</title>
        <meta name="description" content="CRM completo: capte leads com formulários, gerencie pipeline kanban, atenda no WhatsApp Cloud API e automatize com IA. Tudo em uma única plataforma." />
        <link rel="canonical" href="https://marketize-forms.lovable.app/" />
        <meta property="og:title" content="Marketize CRM — CRM completo com formulários, WhatsApp e automações" />
        <meta property="og:description" content="CRM completo: formulários, pipeline kanban, WhatsApp Cloud API, chatbot e automações em uma plataforma só." />
        <meta property="og:url" content="https://marketize-forms.lovable.app/" />
      </Helmet>
      {/* Nav */}
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="container flex h-16 items-center justify-between">
          <Logo />
          <nav className="hidden md:flex items-center gap-8 text-sm">
            <a href="#features" className="text-muted-foreground hover:text-foreground transition-colors">Recursos</a>
            <a href="#how" className="text-muted-foreground hover:text-foreground transition-colors">Como funciona</a>
            <a href="#pricing" className="text-muted-foreground hover:text-foreground transition-colors">Preços</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Button asChild><Link to="/dashboard">Ir para o app</Link></Button>
            ) : (
              <Button asChild><Link to="/auth">Entrar</Link></Button>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-soft -z-10" />
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-primary/10 rounded-full blur-3xl -z-10" />
        <div className="container py-24 md:py-32 text-center max-w-4xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-soft text-primary text-xs font-medium mb-6 animate-fade-in">
            <Sparkles className="h-3 w-3" />
            O CRM do ecossistema Marketize
          </div>
          <h1 className="font-display text-5xl md:text-7xl leading-[1.05] mb-6 animate-slide-up">
            Capte, qualifique e <span className="gradient-text">venda</span>.<br />
            Tudo em um <span className="gradient-text">só lugar</span>.
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 animate-slide-up" style={{ animationDelay: "100ms" }}>
            Marketize CRM une formulários inteligentes, pipeline kanban, WhatsApp Cloud API e automações com IA. Da primeira interação ao fechamento, sem trocar de ferramenta.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 animate-slide-up" style={{ animationDelay: "200ms" }}>
            <Button asChild size="lg" className="h-12 px-6 text-base shadow-glow">
              <Link to="/auth">Acessar plataforma <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-12 px-6 text-base">
              <a href="#features">Ver recursos</a>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-6">Acesso restrito • Apenas usuários autorizados</p>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="container py-24">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="font-display text-4xl md:text-5xl mb-4">Um CRM que faz o ciclo completo</h2>
          <p className="text-muted-foreground text-lg">Captação, qualificação, atendimento e fechamento. Sem precisar amarrar HubSpot + Typeform + ZapChat.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { icon: Layers, title: "Formulários inteligentes", desc: "Construtor visual e geração por IA. 17 tipos de campo, lógica condicional e score." },
            { icon: Users, title: "Contatos & Empresas", desc: "Base 360º de quem entra: pessoa, empresa, tags, custom fields, histórico e UTMs." },
            { icon: Kanban, title: "Pipeline Kanban", desc: "Estágios customizáveis, drag-and-drop, forecast e motivos de perda. Em breve." },
            { icon: MessageCircle, title: "WhatsApp Cloud API", desc: "Conecte seu número Meta oficial, atenda no inbox e dispare templates. Em breve." },
            { icon: Zap, title: "Chatbot fluxo + IA", desc: "Monte fluxos visuais com fallback para IA treinada na sua base de conhecimento." },
            { icon: BarChart3, title: "Analytics & resumos IA", desc: "Funil, conversão, ROI por UTM e resumos executivos gerados automaticamente." },
          ].map((f) => (
            <div key={f.title} className="p-6 rounded-2xl bg-card border border-border/60 shadow-elev-sm hover:shadow-elev-md transition-shadow">
              <div className="h-10 w-10 rounded-xl bg-primary-soft flex items-center justify-center mb-4">
                <f.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-semibold text-lg mb-2">{f.title}</h3>
              <p className="text-muted-foreground text-sm">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="container py-24">
        <div className="rounded-3xl bg-gradient-hero p-12 md:p-16 text-center text-primary-foreground shadow-glow">
          <h2 className="font-display text-4xl md:text-5xl mb-4">Já tem acesso?</h2>
          <p className="text-lg opacity-90 mb-8 max-w-xl mx-auto">Entre com suas credenciais e gerencie seus formulários e leads.</p>
          <Button asChild size="lg" variant="secondary" className="h-12 px-6 text-base">
            <Link to="/auth">Acessar plataforma <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
      </section>

      <footer className="border-t border-border/60 py-8">
        <div className="container flex flex-col md:flex-row items-center justify-between gap-4">
          <Logo />
          <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} Marketize. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
