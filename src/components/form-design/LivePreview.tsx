import { Theme, normalizeTheme, RADIUS_MAP } from "@/lib/forms";

interface Props {
  slug: string;
  theme: Theme;
  className?: string;
}

export const LivePreview = ({ slug, theme, className }: Props) => {
  const t = normalizeTheme(theme);
  const url = `/embed/${slug}?preview=1&t=${encodeURIComponent(JSON.stringify(t))}`;
  return (
    <div className={className}>
      <div className="h-full w-full rounded-2xl overflow-hidden border border-border bg-card shadow-elev-md">
        <iframe
          key={JSON.stringify(t)}
          src={url}
          className="w-full h-full"
          title="Preview"
        />
      </div>
    </div>
  );
};

// Re-export so other places can use the same RADIUS_MAP
export { RADIUS_MAP };
