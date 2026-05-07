import { Theme } from "./forms";

export const FONTS = [
  { value: "Inter", label: "Inter" },
  { value: "Plus Jakarta Sans", label: "Plus Jakarta" },
  { value: "Manrope", label: "Manrope" },
  { value: "Space Grotesk", label: "Space Grotesk" },
  { value: "Poppins", label: "Poppins" },
  { value: "Raleway", label: "Raleway" },
  { value: "Playfair Display", label: "Playfair" },
  { value: "DM Serif Display", label: "DM Serif" },
  { value: "Lora", label: "Lora" },
  { value: "JetBrains Mono", label: "JetBrains Mono" },
];

export const STOCK_BACKGROUNDS = [
  "https://images.unsplash.com/photo-1557683316-973673baf926?w=1600",
  "https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=1600",
  "https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=1600",
  "https://images.unsplash.com/photo-1505765050516-f72dcac9c60e?w=1600",
  "https://images.unsplash.com/photo-1497436072909-60f360e1d4b1?w=1600",
  "https://images.unsplash.com/photo-1523712999610-f77fbcfc3843?w=1600",
  "https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=1600",
  "https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1600",
];

export const PRESETS: { id: string; name: string; theme: Partial<Theme> }[] = [
  {
    id: "clean",
    name: "Clean",
    theme: {
      primary: "243 82% 62%",
      background: { type: "color", color: "0 0% 100%" },
      text: { color: "222 47% 11%", size: "md" },
      font: { heading: "Plus Jakarta Sans", body: "Inter" },
      button: { style: "solid", radius: "lg" },
      layout: "centered",
    },
  },
  {
    id: "midnight",
    name: "Midnight",
    theme: {
      primary: "270 95% 75%",
      background: {
        type: "gradient",
        gradient: { from: "240 30% 8%", to: "260 40% 18%", angle: 135 },
      },
      text: { color: "0 0% 98%", size: "md" },
      font: { heading: "Space Grotesk", body: "Inter" },
      button: { style: "solid", radius: "full" },
      layout: "centered",
    },
  },
  {
    id: "sunset",
    name: "Sunset",
    theme: {
      primary: "20 95% 55%",
      background: {
        type: "gradient",
        gradient: { from: "30 100% 70%", to: "340 90% 65%", angle: 160 },
      },
      text: { color: "0 0% 100%", size: "md" },
      font: { heading: "DM Serif Display", body: "Inter" },
      button: { style: "solid", radius: "full" },
      layout: "centered",
    },
  },
  {
    id: "ocean",
    name: "Ocean",
    theme: {
      primary: "200 95% 45%",
      background: {
        type: "gradient",
        gradient: { from: "190 80% 92%", to: "220 70% 80%", angle: 180 },
      },
      text: { color: "215 40% 18%", size: "md" },
      font: { heading: "Manrope", body: "Inter" },
      button: { style: "solid", radius: "lg" },
      layout: "centered",
    },
  },
  {
    id: "forest",
    name: "Forest",
    theme: {
      primary: "150 60% 35%",
      background: {
        type: "gradient",
        gradient: { from: "140 30% 96%", to: "150 25% 85%", angle: 200 },
      },
      text: { color: "150 40% 15%", size: "md" },
      font: { heading: "Lora", body: "Inter" },
      button: { style: "soft", radius: "md" },
      layout: "centered",
    },
  },
  {
    id: "mono",
    name: "Mono",
    theme: {
      primary: "0 0% 10%",
      background: { type: "color", color: "0 0% 98%" },
      text: { color: "0 0% 10%", size: "md" },
      font: { heading: "JetBrains Mono", body: "JetBrains Mono" },
      button: { style: "outline", radius: "none" },
      layout: "centered",
    },
  },
  {
    id: "pastel",
    name: "Pastel",
    theme: {
      primary: "330 75% 60%",
      background: { type: "color", color: "40 100% 97%" },
      text: { color: "330 30% 25%", size: "md" },
      font: { heading: "Playfair Display", body: "Raleway" },
      button: { style: "soft", radius: "full" },
      layout: "centered",
    },
  },
  {
    id: "bold",
    name: "Bold",
    theme: {
      primary: "0 85% 55%",
      background: { type: "color", color: "0 0% 5%" },
      text: { color: "0 0% 100%", size: "lg" },
      font: { heading: "Space Grotesk", body: "Inter" },
      button: { style: "solid", radius: "none" },
      layout: "centered",
    },
  },
];
