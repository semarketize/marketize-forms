import { useState } from "react";
import { Input } from "@/components/ui/input";

// Convert "H S% L%" <-> "#hex"
function hslToHex(hsl: string): string {
  const m = hsl.match(/(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/);
  if (!m) return "#000000";
  const h = +m[1] / 360, s = +m[2] / 100, l = +m[3] / 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function hexToHsl(hex: string): string {
  const m = hex.replace("#", "").match(/.{2}/g);
  if (!m) return "0 0% 0%";
  const [r, g, b] = m.map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

interface Props {
  value: string; // HSL string
  onChange: (hsl: string) => void;
}

export const ColorPicker = ({ value, onChange }: Props) => {
  const [hex, setHex] = useState(hslToHex(value));
  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={hex}
        onChange={(e) => {
          setHex(e.target.value);
          onChange(hexToHsl(e.target.value));
        }}
        className="h-9 w-12 rounded border border-border cursor-pointer"
      />
      <Input
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setHex(hslToHex(e.target.value));
        }}
        className="font-mono text-xs"
        placeholder="243 82% 62%"
      />
    </div>
  );
};
