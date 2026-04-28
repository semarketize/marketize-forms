import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Sparkles } from "lucide-react";

const FormEditor = () => (
  <AppLayout>
    <div className="container max-w-4xl py-12">
      <Card className="p-12 text-center">
        <Sparkles className="h-10 w-10 text-primary mx-auto mb-4" />
        <h2 className="font-display text-3xl mb-2">Construtor em construção</h2>
        <p className="text-muted-foreground">O editor visual de campos com lógica condicional e lead scoring chegará na próxima etapa.</p>
      </Card>
    </div>
  </AppLayout>
);

export default FormEditor;
