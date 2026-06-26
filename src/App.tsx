import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AdminRoute } from "@/components/AdminRoute";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import Forms from "./pages/Forms";
import FormAICreate from "./pages/FormAICreate";
import FormEditor from "./pages/FormEditor";
import FormAnalytics from "./pages/FormAnalytics";
import FormPublic from "./pages/FormPublic";
import Leads from "./pages/Leads";
import LeadDetail from "./pages/LeadDetail";
import Contacts from "./pages/Contacts";
import Companies from "./pages/Companies";
import ComingSoon from "./pages/ComingSoon";
import Settings from "./pages/Settings";
import Admin from "./pages/Admin";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/f/:slug" element={<FormPublic />} />
            <Route path="/embed/:slug" element={<FormPublic embed />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/forms" element={<ProtectedRoute><Forms /></ProtectedRoute>} />
            <Route path="/forms/new-ai" element={<ProtectedRoute><FormAICreate /></ProtectedRoute>} />
            <Route path="/forms/:id/edit" element={<ProtectedRoute><FormEditor /></ProtectedRoute>} />
            <Route path="/forms/:id/analytics" element={<ProtectedRoute><FormAnalytics /></ProtectedRoute>} />
            <Route path="/leads" element={<ProtectedRoute><Leads /></ProtectedRoute>} />
            <Route path="/leads/:id" element={<ProtectedRoute><LeadDetail /></ProtectedRoute>} />
            <Route path="/contacts" element={<ProtectedRoute><Contacts /></ProtectedRoute>} />
            <Route path="/companies" element={<ProtectedRoute><Companies /></ProtectedRoute>} />
            <Route path="/pipeline" element={<ProtectedRoute><ComingSoon title="Pipeline de Vendas" description="Kanban de deals com estágios customizáveis, drag-and-drop, forecast e motivos de perda. Chegando na Fase 2." /></ProtectedRoute>} />
            <Route path="/inbox" element={<ProtectedRoute><ComingSoon title="Atendimento WhatsApp" description="Inbox unificado com WhatsApp Cloud API oficial, templates, atribuição e SLA. Chegando na Fase 4." /></ProtectedRoute>} />
            <Route path="/automations" element={<ProtectedRoute><ComingSoon title="Automações" description="Workflows visuais (se X então Y): triggers do CRM e ações como criar tarefa, mudar estágio, enviar template WhatsApp e mais. Chegando na Fase 6." /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute><ComingSoon title="Relatórios" description="Dashboard executivo, conversão por estágio, ROI por UTM/canal, ranking de vendedores e resumos gerados por IA. Chegando na Fase 7." /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
