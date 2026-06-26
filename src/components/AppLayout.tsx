import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  Users,
  Building2,
  Kanban,
  MessageCircle,
  Workflow,
  BarChart3,
  Settings,
  LogOut,
  Shield,
  UserPlus,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { useRole } from "@/hooks/useRole";
import { cn } from "@/lib/utils";

type NavItem = {
  to: string;
  icon: typeof LayoutDashboard;
  label: string;
  section?: string;
  soon?: boolean;
};

const navItems: NavItem[] = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard", section: "Geral" },

  { to: "/contacts", icon: UserPlus, label: "Contatos", section: "CRM" },
  { to: "/companies", icon: Building2, label: "Empresas", section: "CRM" },
  { to: "/pipeline", icon: Kanban, label: "Pipeline", section: "CRM", soon: true },
  { to: "/leads", icon: Users, label: "Leads", section: "CRM" },

  { to: "/forms", icon: FileText, label: "Formulários", section: "Captação" },

  { to: "/inbox", icon: MessageCircle, label: "Atendimento", section: "Conversas", soon: true },
  { to: "/automations", icon: Workflow, label: "Automações", section: "Conversas", soon: true },

  { to: "/reports", icon: BarChart3, label: "Relatórios", section: "Análise", soon: true },
  { to: "/settings", icon: Settings, label: "Configurações", section: "Conta" },
];

const mobileItems = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Início" },
  { to: "/contacts", icon: UserPlus, label: "Contatos" },
  { to: "/forms", icon: FileText, label: "Formul." },
  { to: "/leads", icon: Users, label: "Leads" },
];

export const AppLayout = ({ children }: { children: React.ReactNode }) => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { isSuperAdmin } = useRole();

  const items: NavItem[] = isSuperAdmin
    ? [...navItems, { to: "/admin", icon: Shield, label: "Admin", section: "Conta" }]
    : navItems;

  const grouped = items.reduce<Record<string, NavItem[]>>((acc, it) => {
    const k = it.section || "";
    (acc[k] = acc[k] || []).push(it);
    return acc;
  }, {});

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const initials = (user?.user_metadata?.full_name || user?.email || "U")
    .split(" ").map((s: string) => s[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="min-h-screen flex bg-background">
      <aside className="hidden md:flex w-64 flex-col border-r border-border bg-sidebar">
        <div className="px-6 py-6">
          <Logo />
        </div>
        <nav className="flex-1 px-3 space-y-4 overflow-y-auto pb-4">
          {Object.entries(grouped).map(([section, list]) => (
            <div key={section}>
              {section && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {section}
                </p>
              )}
              <div className="space-y-0.5">
                {list.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                        isActive
                          ? "bg-primary-soft text-primary"
                          : "text-sidebar-foreground hover:bg-sidebar-accent"
                      )
                    }
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.soon && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-semibold">
                        EM BREVE
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="p-3 border-t border-border">
          <div className="flex items-center gap-3 px-2 py-2">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-primary text-primary-foreground text-xs">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.user_metadata?.full_name || "Usuário"}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
            <Button variant="ghost" size="icon" onClick={handleSignOut} title="Sair">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden border-b border-border bg-background px-4 py-3 flex items-center justify-between">
          <Logo />
          <Button variant="ghost" size="icon" onClick={handleSignOut}><LogOut className="h-4 w-4" /></Button>
        </header>
        <main className="flex-1 overflow-y-auto">{children}</main>
        <nav className="md:hidden border-t border-border bg-background grid grid-cols-4">
          {mobileItems.map((item) => (
            <NavLink key={item.to} to={item.to}
              className={({ isActive }) =>
                cn("flex flex-col items-center justify-center gap-1 py-2 text-[10px]",
                  isActive ? "text-primary" : "text-muted-foreground"
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
};
