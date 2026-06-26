import { AppLayout } from "@/components/AppLayout";
import { Helmet } from "react-helmet-async";
import { Sparkles } from "lucide-react";

export const ComingSoon = ({ title, description }: { title: string; description: string }) => {
  return (
    <AppLayout>
      <Helmet><title>{title} — Marketize CRM</title></Helmet>
      <div className="min-h-[70vh] flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary mb-6">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="font-display text-3xl md:text-4xl mb-3">{title}</h1>
          <p className="text-muted-foreground">{description}</p>
          <p className="text-xs text-muted-foreground mt-6">Esta seção faz parte do roadmap do Marketize CRM e está em construção.</p>
        </div>
      </div>
    </AppLayout>
  );
};

export default ComingSoon;
