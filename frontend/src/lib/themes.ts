import type { components } from "@/lib/api-schema";

export type ThemeName = components["schemas"]["ThemeEnum"];

type Theme = {
  label: string;
  /** Swatch for the picker: background, accent */
  swatch: [string, string];
  /** Extra classes on the page wrapper (colors come from [data-profile-theme] in globals.css) */
  page?: string;
  font?: string;
  link: string;
  iconLink: string;
  card: string;
  chip: string;
  heading: string;
  contact: string;
  avatar: string;
};

export const THEMES: Record<ThemeName, Theme> = {
  minimal: {
    label: "Минимализм",
    swatch: ["#ffffff", "#171717"],
    link: "rounded-lg border hover:bg-muted",
    iconLink: "rounded-full border hover:bg-muted",
    card: "rounded-lg border",
    chip: "rounded-full border",
    heading: "text-lg font-semibold",
    contact: "rounded-xl bg-muted",
    avatar: "rounded-full",
  },
  dark: {
    label: "Тёмная",
    swatch: ["#1b1c22", "#f4f4f5"],
    link: "rounded-lg border bg-card hover:bg-muted",
    iconLink: "rounded-full border bg-card hover:bg-muted",
    card: "rounded-lg border bg-card",
    chip: "rounded-full border bg-card",
    heading: "text-lg font-semibold",
    contact: "rounded-xl border bg-card",
    avatar: "rounded-full ring-2 ring-border",
  },
  developer: {
    label: "Разработчик",
    swatch: ["#1a2233", "#4ade80"],
    font: "font-mono",
    link: "rounded-md border border-dashed hover:border-solid hover:border-profile-accent hover:text-profile-accent",
    iconLink: "rounded-md border border-dashed hover:border-profile-accent hover:text-profile-accent",
    card: "rounded-md border bg-card",
    chip: "rounded-md border bg-card text-profile-accent before:content-['#']",
    heading: "text-base font-semibold text-profile-accent before:content-['//_']",
    contact: "rounded-md border border-dashed",
    avatar: "rounded-md",
  },
  portfolio: {
    label: "Портфолио",
    swatch: ["#faf6f0", "#b4552d"],
    link: "rounded-xl bg-card shadow-sm ring-1 ring-border hover:shadow-md",
    iconLink: "rounded-full bg-card shadow-sm ring-1 ring-border hover:shadow-md",
    card: "rounded-xl bg-card shadow-sm ring-1 ring-border",
    chip: "rounded-full bg-card ring-1 ring-border",
    heading: "text-xs font-semibold tracking-[0.2em] text-profile-accent uppercase",
    contact: "rounded-2xl bg-card shadow-sm ring-1 ring-border",
    avatar: "rounded-full ring-4 ring-card shadow-md",
  },
  creative: {
    label: "Креатив",
    swatch: ["#9333ea", "#fb923c"],
    page: "bg-linear-to-br from-violet-600 via-fuchsia-500 to-orange-400",
    link: "rounded-full bg-card text-card-foreground shadow-lg hover:scale-[1.02]",
    iconLink: "rounded-full bg-card text-card-foreground shadow-lg hover:scale-105",
    card: "rounded-3xl bg-card text-card-foreground shadow-xl [&_.text-muted-foreground]:text-card-foreground/70",
    chip: "rounded-full bg-muted backdrop-blur",
    heading: "text-2xl font-bold",
    contact: "rounded-3xl bg-muted backdrop-blur",
    avatar: "rounded-full ring-4 ring-white/70 shadow-xl",
  },
};

export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];

// --- Theme editor: tweaks on top of a theme (Profile.theme_custom) ----------------------

export type ThemeCustom = components["schemas"]["ThemeCustom"];
export type ThemeFont = NonNullable<ThemeCustom["font"]>;
export type ButtonShape = NonNullable<ThemeCustom["buttons"]>;

export const THEME_FONTS: Record<Exclude<ThemeFont, "">, { label: string; className: string }> = {
  sans: { label: "Обычный", className: "font-sans" },
  serif: { label: "С засечками", className: "font-serif" },
  mono: { label: "Моноширинный", className: "font-mono" },
  // Unbounded is too loud for body text: only the name and the headings
  display: { label: "Акцентный", className: "font-sans [&_h1]:font-display [&_h2]:font-display" },
};

export const BUTTON_SHAPES: Record<Exclude<ButtonShape, "">, string> = {
  square: "Строгие",
  rounded: "Скруглённые",
  pill: "Овальные",
};

export const ACCENT_COLORS = ["#171717", "#2a78d6", "#3d5afe", "#7c3aed", "#db2777", "#e11d48", "#b4552d", "#ea580c", "#16a34a", "#0d9488"];
export const BACKGROUND_COLORS = ["#ffffff", "#faf6f0", "#f1f5f9", "#fdf2f8", "#ecfdf5", "#fefce8", "#1b1c22", "#0f172a", "#1c1917", "#14281d"];

/** Relative luminance (WCAG) of "#rrggbb" */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two "#rrggbb" colors, 1 to 21 */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Text on this color should be light */
export function isDarkColor(hex: string): boolean {
  return luminance(hex) < 0.4;
}

/**
 * CSS variables for the custom colors. They override the theme's own ([data-profile-theme] in
 * globals.css): the background sets the whole palette (text, cards, borders are mixed from it),
 * the accent colors the main button, links and highlights.
 */
export function customThemeStyle(custom: ThemeCustom | undefined): React.CSSProperties {
  const vars: Record<string, string> = {};
  const bg = custom?.background;
  if (bg) {
    const dark = isDarkColor(bg);
    const fg = dark ? "#f4f4f5" : "#18181b";
    Object.assign(vars, {
      "--background": bg,
      "--foreground": fg,
      "--card": `color-mix(in oklab, ${bg}, white ${dark ? 7 : 65}%)`,
      "--card-foreground": fg,
      "--muted": `color-mix(in oklab, ${bg}, ${fg} 7%)`,
      "--muted-foreground": `color-mix(in oklab, ${fg}, ${bg} 38%)`,
      "--border": `color-mix(in oklab, ${bg}, ${fg} 15%)`,
      // A gradient page background (the "creative" theme) would cover the color
      backgroundImage: "none",
    });
  }
  const accent = custom?.accent;
  if (accent) {
    vars["--profile-accent"] = accent;
    vars["--profile-accent-foreground"] = isDarkColor(accent) ? "#ffffff" : "#18181b";
  }
  return vars as React.CSSProperties;
}
