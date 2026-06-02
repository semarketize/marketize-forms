import { Theme, normalizeTheme } from "@/lib/forms";
import { PRESETS, FONTS, STOCK_BACKGROUNDS } from "@/lib/themePresets";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ColorPicker } from "./ColorPicker";
import { ImageUploader } from "./ImageUploader";
import { Sparkles, Type as TypeIcon, Palette, Image as ImageIcon, Layout, MousePointerClick, Eye, Wand2, Move, Smartphone, AlignLeft, AlignCenter, AlignRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  theme: Theme;
  onChange: (t: Theme) => void;
}

export const DesignPanel = ({ theme: rawTheme, onChange }: Props) => {
  const theme = normalizeTheme(rawTheme);
  const update = (patch: Partial<Theme>) => onChange({ ...theme, ...patch });

  const applyPreset = (presetId: string) => {
    const p = PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    onChange(normalizeTheme({ ...theme, ...p.theme, preset: presetId, logo: theme.logo, branding: theme.branding }));
  };

  return (
    <div className="p-4 space-y-1">
      <Accordion type="multiple" defaultValue={["presets", "background"]}>
        {/* PRESETS */}
        <AccordionItem value="presets">
          <AccordionTrigger className="text-sm py-3">
            <span className="flex items-center gap-2"><Wand2 className="h-4 w-4" />Presets</span>
          </AccordionTrigger>
          <AccordionContent>
            <div className="grid grid-cols-2 gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => applyPreset(p.id)}
                  className={cn(
                    "p-3 rounded-lg border-2 text-left transition-all hover:border-primary",
                    theme.preset === p.id ? "border-primary ring-2 ring-primary/20" : "border-border"
                  )}
                  style={{
                    background: p.theme.background?.type === "gradient"
                      ? `linear-gradient(${p.theme.background.gradient!.angle}deg, hsl(${p.theme.background.gradient!.from}), hsl(${p.theme.background.gradient!.to}))`
                      : `hsl(${p.theme.background?.color || "0 0% 100%"})`,
                  }}
                >
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full" style={{ background: `hsl(${p.theme.primary})` }} />
                    <span className="text-xs font-medium" style={{ color: `hsl(${p.theme.text?.color || "0 0% 0%"})` }}>
                      {p.name}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* COLORS */}
        <AccordionItem value="colors">
          <AccordionTrigger className="text-sm py-3">
            <span className="flex items-center gap-2"><Palette className="h-4 w-4" />Cores</span>
          </AccordionTrigger>
          <AccordionContent className="space-y-3">
            <div>
              <Label className="text-xs">Cor primária</Label>
              <ColorPicker value={theme.primary} onChange={(v) => update({ primary: v })} />
            </div>
            <div>
              <Label className="text-xs">Cor do texto</Label>
              <ColorPicker value={theme.text.color} onChange={(v) => update({ text: { ...theme.text, color: v } })} />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* BACKGROUND */}
        <AccordionItem value="background">
          <AccordionTrigger className="text-sm py-3">
            <span className="flex items-center gap-2"><ImageIcon className="h-4 w-4" />Plano de fundo</span>
          </AccordionTrigger>
          <AccordionContent>
            <Tabs
              value={theme.background.type}
              onValueChange={(v) => update({ background: { ...theme.background, type: v as any } })}
            >
              <TabsList className="grid grid-cols-3 w-full">
                <TabsTrigger value="color">Cor</TabsTrigger>
                <TabsTrigger value="gradient">Gradiente</TabsTrigger>
                <TabsTrigger value="image">Imagem</TabsTrigger>
              </TabsList>

              <TabsContent value="color" className="pt-3">
                <ColorPicker
                  value={theme.background.color || "0 0% 100%"}
                  onChange={(v) => update({ background: { ...theme.background, color: v } })}
                />
              </TabsContent>

              <TabsContent value="gradient" className="pt-3 space-y-3">
                <div>
                  <Label className="text-xs">De</Label>
                  <ColorPicker
                    value={theme.background.gradient?.from || "243 82% 62%"}
                    onChange={(v) =>
                      update({
                        background: {
                          ...theme.background,
                          gradient: { ...(theme.background.gradient || { to: "0 0% 100%", angle: 135 }), from: v },
                        },
                      })
                    }
                  />
                </div>
                <div>
                  <Label className="text-xs">Para</Label>
                  <ColorPicker
                    value={theme.background.gradient?.to || "0 0% 100%"}
                    onChange={(v) =>
                      update({
                        background: {
                          ...theme.background,
                          gradient: { ...(theme.background.gradient || { from: "243 82% 62%", angle: 135 }), to: v },
                        },
                      })
                    }
                  />
                </div>
                <div>
                  <Label className="text-xs">Ângulo: {theme.background.gradient?.angle || 135}°</Label>
                  <Slider
                    min={0} max={360} step={5}
                    value={[theme.background.gradient?.angle || 135]}
                    onValueChange={([v]) =>
                      update({
                        background: {
                          ...theme.background,
                          gradient: { ...(theme.background.gradient || { from: "243 82% 62%", to: "0 0% 100%" }), angle: v },
                        },
                      })
                    }
                  />
                </div>
              </TabsContent>

              <TabsContent value="image" className="pt-3 space-y-3">
                <ImageUploader
                  value={theme.background.image?.url}
                  onChange={(url) =>
                    update({
                      background: {
                        ...theme.background,
                        image: url
                          ? { url, blur: theme.background.image?.blur ?? 0, overlay: theme.background.image?.overlay ?? 30, position: "cover" }
                          : undefined,
                      },
                    })
                  }
                  label="Enviar imagem de fundo"
                />
                <div>
                  <Label className="text-xs mb-1.5 block">Galeria</Label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {STOCK_BACKGROUNDS.map((url) => (
                      <button
                        key={url}
                        onClick={() =>
                          update({
                            background: {
                              ...theme.background,
                              type: "image",
                              image: { url, blur: 0, overlay: 30, position: "cover" },
                            },
                          })
                        }
                        className="aspect-square rounded-md overflow-hidden border border-border hover:ring-2 hover:ring-primary"
                      >
                        <img src={url} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
                {theme.background.image && (
                  <>
                    <div>
                      <Label className="text-xs">Desfoque: {theme.background.image.blur}px</Label>
                      <Slider
                        min={0} max={20} step={1}
                        value={[theme.background.image.blur]}
                        onValueChange={([v]) =>
                          update({ background: { ...theme.background, image: { ...theme.background.image!, blur: v } } })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Overlay escuro: {theme.background.image.overlay}%</Label>
                      <Slider
                        min={0} max={90} step={5}
                        value={[theme.background.image.overlay]}
                        onValueChange={([v]) =>
                          update({ background: { ...theme.background, image: { ...theme.background.image!, overlay: v } } })
                        }
                      />
                    </div>
                  </>
                )}
              </TabsContent>
            </Tabs>
          </AccordionContent>
        </AccordionItem>

        {/* TYPOGRAPHY */}
        <AccordionItem value="typography">
          <AccordionTrigger className="text-sm py-3">
            <span className="flex items-center gap-2"><TypeIcon className="h-4 w-4" />Tipografia</span>
          </AccordionTrigger>
          <AccordionContent className="space-y-3">
            <div>
              <Label className="text-xs">Fonte do título</Label>
              <Select value={theme.font.heading} onValueChange={(v) => update({ font: { ...theme.font, heading: v } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FONTS.map((f) => <SelectItem key={f.value} value={f.value} style={{ fontFamily: f.value }}>{f.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Fonte do corpo</Label>
              <Select value={theme.font.body} onValueChange={(v) => update({ font: { ...theme.font, body: v } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FONTS.map((f) => <SelectItem key={f.value} value={f.value} style={{ fontFamily: f.value }}>{f.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Tamanho base</Label>
              <Select value={theme.text.size} onValueChange={(v) => update({ text: { ...theme.text, size: v as any } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sm">Pequeno</SelectItem>
                  <SelectItem value="md">Médio</SelectItem>
                  <SelectItem value="lg">Grande</SelectItem>
                  <SelectItem value="xl">Extra grande</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* BUTTONS */}
        <AccordionItem value="button">
          <AccordionTrigger className="text-sm py-3">
            <span className="flex items-center gap-2"><MousePointerClick className="h-4 w-4" />Botões</span>
          </AccordionTrigger>
          <AccordionContent className="space-y-3">
            <div>
              <Label className="text-xs">Estilo</Label>
              <Select value={theme.button.style} onValueChange={(v) => update({ button: { ...theme.button, style: v as any } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="solid">Sólido</SelectItem>
                  <SelectItem value="outline">Contorno</SelectItem>
                  <SelectItem value="soft">Suave</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Arredondamento</Label>
              <Select value={theme.button.radius} onValueChange={(v) => update({ button: { ...theme.button, radius: v as any } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Quadrado</SelectItem>
                  <SelectItem value="sm">Levemente</SelectItem>
                  <SelectItem value="md">Médio</SelectItem>
                  <SelectItem value="lg">Bastante</SelectItem>
                  <SelectItem value="full">Pílula</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* LAYOUT */}
        <AccordionItem value="layout">
          <AccordionTrigger className="text-sm py-3">
            <span className="flex items-center gap-2"><Layout className="h-4 w-4" />Layout</span>
          </AccordionTrigger>
          <AccordionContent>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "centered", label: "Centralizado" },
                { id: "split-left", label: "Mídia esquerda" },
                { id: "split-right", label: "Mídia direita" },
                { id: "fullscreen-bg", label: "Imagem de fundo" },
              ].map((l) => (
                <button
                  key={l.id}
                  onClick={() => update({ layout: l.id as any })}
                  className={cn(
                    "p-3 rounded-lg border-2 text-xs transition-all",
                    theme.layout === l.id ? "border-primary bg-primary-soft" : "border-border hover:border-primary/50"
                  )}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* LOGO */}
        <AccordionItem value="logo">
          <AccordionTrigger className="text-sm py-3">
            <span className="flex items-center gap-2"><Sparkles className="h-4 w-4" />Logo</span>
          </AccordionTrigger>
          <AccordionContent className="space-y-3">
            <ImageUploader
              value={theme.logo?.url}
              onChange={(url) =>
                update({ logo: url ? { url, position: theme.logo?.position || "top-left", size: theme.logo?.size || 40 } : undefined })
              }
              label="Enviar logo"
            />
            {theme.logo && (
              <>
                <div>
                  <Label className="text-xs">Posição</Label>
                  <Select
                    value={theme.logo.position}
                    onValueChange={(v) => update({ logo: { ...theme.logo!, position: v as any } })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="top-left">Superior esquerda</SelectItem>
                      <SelectItem value="top-center">Superior centro</SelectItem>
                      <SelectItem value="top-right">Superior direita</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Tamanho: {theme.logo.size}px</Label>
                  <Slider
                    min={20} max={120} step={4}
                    value={[theme.logo.size]}
                    onValueChange={([v]) => update({ logo: { ...theme.logo!, size: v } })}
                  />
                </div>
              </>
            )}
          </AccordionContent>
        </AccordionItem>

        {/* BRANDING */}
        <AccordionItem value="branding">
          <AccordionTrigger className="text-sm py-3">
            <span className="flex items-center gap-2"><Eye className="h-4 w-4" />Marca</span>
          </AccordionTrigger>
          <AccordionContent>
            <div className="flex items-center justify-between">
              <Label className="text-sm">Ocultar "Feito com Marketize"</Label>
              <Switch
                checked={theme.branding.hideMarketize}
                onCheckedChange={(v) => update({ branding: { hideMarketize: v } })}
              />
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
};
