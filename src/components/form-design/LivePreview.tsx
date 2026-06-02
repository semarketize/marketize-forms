import { useState } from "react";
import { Theme, normalizeTheme, RADIUS_MAP } from "@/lib/forms";
import { Monitor, Tablet, Smartphone, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  slug: string;
  theme: Theme;
  className?: string;
}

type Device = "desktop" | "tablet" | "mobile";

const DEVICE_SIZE: Record<Device, { w: number | null; h: number | null; label: string }> = {
  desktop: { w: null, h: null, label: "Desktop" },
  tablet: { w: 768, h: 1024, label: "Tablet" },
  mobile: { w: 390, h: 780, label: "Mobile" },
};

export const LivePreview = ({ slug, theme, className }: Props) => {
  const t = normalizeTheme(theme);
  const url = `/embed/${slug}?preview=1&t=${encodeURIComponent(JSON.stringify(t))}`;
  const [device, setDevice] = useState<Device>("desktop");
  const size = DEVICE_SIZE[device];

  return (
    <div className={cn("flex flex-col h-full", className)}>
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border border-border rounded-t-2xl bg-card">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-muted">
          {(["desktop", "tablet", "mobile"] as Device[]).map((d) => {
            const Icon = d === "desktop" ? Monitor : d === "tablet" ? Tablet : Smartphone;
            const active = device === d;
            return (
              <button
                key={d}
                onClick={() => setDevice(d)}
                aria-label={`Pré-visualizar em ${DEVICE_SIZE[d].label}`}
                aria-pressed={active}
                className={cn(
                  "h-8 w-8 inline-flex items-center justify-center rounded-md transition-colors",
                  active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
          <span className="hidden md:inline text-xs text-muted-foreground px-2">
            {size.w ? `${size.w}×${size.h}` : "100%"}
          </span>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          Abrir <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* Preview area */}
      <div className="flex-1 overflow-auto border-x border-b border-border rounded-b-2xl bg-muted/40 p-3 flex items-start justify-center">
        <div
          className="bg-card shadow-elev-md rounded-xl overflow-hidden border border-border transition-all"
          style={{
            width: size.w ? `${size.w}px` : "100%",
            height: size.h ? `${size.h}px` : "100%",
            maxWidth: "100%",
          }}
        >
          <iframe
            key={JSON.stringify(t) + device}
            src={url}
            className="w-full h-full"
            title="Preview"
          />
        </div>
      </div>
    </div>
  );
};

export { RADIUS_MAP };
