"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ChevronDownIcon, PaletteIcon, PipetteIcon, RotateCcwIcon, TriangleAlertIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { Profile } from "@/lib/api";
import { api, json } from "@/lib/api";
import { keys, useProfile } from "@/lib/queries";
import {
  ACCENT_COLORS,
  BACKGROUND_COLORS,
  BUTTON_SHAPES,
  type ButtonShape,
  contrastRatio,
  THEME_FONTS,
  type ThemeCustom,
  type ThemeFont,
  THEMES,
} from "@/lib/themes";
import { cn } from "@/lib/utils";

const SAVE_DELAY = 400;

/**
 * Tweaks on top of the chosen theme: accent, background, font, button shape. The preview
 * changes at once (the cached profile is updated in place), the server gets the result a
 * moment later, so dragging the color picker doesn't send a request per pixel.
 */
export function ThemeEditor() {
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<boolean | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pending = useRef<ThemeCustom | null>(null);

  // `keepalive` lets the request finish after the tab is closed or reloaded
  async function save(keepalive = false) {
    const next = pending.current;
    pending.current = null;
    clearTimeout(timer.current);
    if (!next) return;
    try {
      const saved = await api<Profile>("/me/profile", { ...json("PATCH", { theme_custom: next }), keepalive });
      queryClient.setQueryData(keys.profile, saved);
    } catch {
      if (keepalive) return; // the page is gone, nobody to tell
      toast.error("Не удалось сохранить оформление");
      queryClient.invalidateQueries({ queryKey: keys.profile });
    }
  }

  // Leaving before the delay is over (another dashboard page, a reload, a closed tab): save now
  useEffect(() => {
    const onPageHide = () => void save(true);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      void save();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once; save() only reads refs
  }, []);

  if (!profile) return null;
  const custom: ThemeCustom = profile.theme_custom ?? {};
  const theme = THEMES[profile.theme ?? "minimal"];
  const changed = Object.values(custom).some(Boolean);
  // Open by default once something is customized
  const expanded = open ?? changed;

  function set(patch: Partial<ThemeCustom>) {
    const next = Object.fromEntries(
      Object.entries({ ...custom, ...patch }).filter(([, value]) => value),
    ) as ThemeCustom;
    queryClient.setQueryData<Profile>(keys.profile, (p) => (p ? { ...p, theme_custom: next } : p));
    pending.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_DELAY);
  }

  // The accent is the main button's color: warn when it melts into the background
  const accent = custom.accent ?? theme.swatch[1];
  const background = custom.background ?? theme.swatch[0];
  const lowContrast = contrastRatio(accent, background) < 1.8;

  return (
    <div className="rounded-xl border">
      <button
        type="button"
        onClick={() => setOpen(!expanded)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm"
      >
        <PaletteIcon className="size-4 text-muted-foreground" />
        <span className="font-medium">Настроить оформление</span>
        <span className="text-muted-foreground">цвета, шрифт и кнопки</span>
        <ChevronDownIcon className={cn("ml-auto size-4 text-muted-foreground transition-transform", expanded && "rotate-180")} />
      </button>
      {expanded && (
        <div className="flex flex-col gap-5 border-t px-4 py-4">
          <ColorRow
            label="Акцент"
            hint="Главная кнопка и выделения"
            colors={ACCENT_COLORS}
            value={custom.accent}
            themeColor={theme.swatch[1]}
            onChange={(accent) => set({ accent })}
          />
          <ColorRow
            label="Фон"
            hint="Текст, карточки и рамки подстроятся сами"
            colors={BACKGROUND_COLORS}
            value={custom.background}
            themeColor={theme.swatch[0]}
            onChange={(background) => set({ background })}
          />
          {lowContrast && (
            <p className="-mt-2 flex items-center gap-2 text-sm text-amber-700 dark:text-amber-400">
              <TriangleAlertIcon className="size-4 shrink-0" /> Кнопки почти не видно на этом фоне: выберите другой акцент.
            </p>
          )}

          <OptionRow label="Шрифт" value={custom.font} onChange={(font) => set({ font: font as ThemeFont })}>
            {(Object.keys(THEME_FONTS) as (keyof typeof THEME_FONTS)[]).map((font) => ({
              value: font,
              label: THEME_FONTS[font].label,
              sample: <span className={cn("text-base", font === "display" ? "font-display" : THEME_FONTS[font].className)}>Аа</span>,
            }))}
          </OptionRow>
          <OptionRow label="Кнопки" value={custom.buttons} onChange={(buttons) => set({ buttons: buttons as ButtonShape })}>
            {(Object.keys(BUTTON_SHAPES) as (keyof typeof BUTTON_SHAPES)[]).map((shape) => ({
              value: shape,
              label: BUTTON_SHAPES[shape],
              sample: (
                <span
                  className={cn(
                    "h-3.5 w-7 bg-foreground/80",
                    shape === "square" ? "rounded-[3px]" : shape === "rounded" ? "rounded-md" : "rounded-full",
                  )}
                />
              ),
            }))}
          </OptionRow>

          {changed && (
            <button
              type="button"
              onClick={() => set({ accent: "", background: "", font: "", buttons: "" })}
              className="flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground"
            >
              <RotateCcwIcon className="size-3.5" /> Вернуть оформление темы
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ColorRow({
  label,
  hint,
  colors,
  value,
  themeColor,
  onChange,
}: {
  label: string;
  hint: string;
  colors: string[];
  value: string | undefined;
  themeColor: string;
  onChange: (color: string) => void;
}) {
  const custom = !!value && !colors.includes(value);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm">
        <span className="font-medium">{label}</span> <span className="text-muted-foreground">· {hint}</span>
      </legend>
      <div className="flex flex-wrap items-center gap-2">
        <Swatch color={themeColor} active={!value} onClick={() => onChange("")} title="Как в теме">
          <RotateCcwIcon className="size-3.5" style={{ color: contrastRatio("#ffffff", themeColor) > 2 ? "#fff" : "#18181b" }} />
        </Swatch>
        <span className="h-6 w-px bg-border" aria-hidden />
        {colors.map((color) => (
          <Swatch key={color} color={color} active={value === color} onClick={() => onChange(color)} title={color} />
        ))}
        {/* Any color: the native picker, its swatch shows the picked color */}
        <label
          title="Свой цвет"
          className={cn(
            "relative flex size-8 cursor-pointer items-center justify-center rounded-full border ring-offset-2 ring-offset-background",
            custom && "ring-2 ring-foreground",
          )}
          style={custom ? { background: value } : { background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}
        >
          {!custom && <PipetteIcon className="size-3.5 text-white drop-shadow" />}
          <input
            type="color"
            value={value || themeColor}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label={`${label}: свой цвет`}
          />
        </label>
      </div>
    </fieldset>
  );
}

function Swatch({
  color,
  active,
  onClick,
  title,
  children,
}: {
  color: string;
  active: boolean;
  onClick: () => void;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      aria-label={title}
      title={title}
      onClick={onClick}
      className={cn(
        "flex size-8 items-center justify-center rounded-full border ring-offset-2 ring-offset-background transition-transform hover:scale-110",
        active && "ring-2 ring-foreground",
      )}
      style={{ background: color }}
    >
      {children}
    </button>
  );
}

function OptionRow({
  label,
  value,
  onChange,
  children: options,
}: {
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  children: { value: string; label: string; sample: React.ReactNode }[];
}) {
  const chip = (active: boolean) =>
    cn(
      "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors hover:bg-muted",
      active && "border-foreground ring-1 ring-foreground",
    );
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        <button type="button" role="radio" aria-checked={!value} onClick={() => onChange("")} className={chip(!value)}>
          Как в теме
        </button>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={chip(value === option.value)}
          >
            {option.sample}
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
