import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export const Logo = ({ className, showWordmark = true }: { className?: string; showWordmark?: boolean }) => {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-brand shadow-glow">
        <Sparkles className="h-4 w-4 text-primary-foreground" strokeWidth={2.5} />
      </div>
      {showWordmark && (
        <span className="text-base font-semibold tracking-tight">
          Marketize <span className="text-muted-foreground font-normal">Forms</span>
        </span>
      )}
    </div>
  );
};
