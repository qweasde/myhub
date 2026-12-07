"use client";

import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import type { Profile } from "@/lib/api";
import { useUpdateProfile } from "@/lib/queries";
import {
  defaultSections,
  GOALS,
  type Goal,
  type Section,
  SECTION_LABELS,
  type SectionOverrides,
  SPHERE_KEYS,
  SPHERES,
  type Sphere,
  visibleSections,
} from "@/lib/spheres";
import { cn } from "@/lib/utils";

/** Sphere, goal and dashboard sections; each change is saved right away. */
export function SphereSettings({ profile }: { profile: Profile }) {
  const update = useUpdateProfile();
  const sphere = profile.sphere ?? "other";
  const goal = profile.goal ?? "clients";
  const overrides = (profile.section_overrides ?? {}) as SectionOverrides;
  const visible = visibleSections(sphere, goal, overrides);

  function save(data: Partial<Profile>) {
    update.mutate(data, { onError: () => toast.error("Не удалось сохранить") });
  }

  function toggle(section: Section, on: boolean) {
    // Store only what differs from the sphere/goal defaults, so later default changes apply
    const defaults = defaultSections(sphere, goal);
    const next = { ...overrides };
    if (defaults.has(section) === on) delete next[section];
    else next[section] = on;
    save({ section_overrides: next });
  }

  return (
    <section className="flex flex-col gap-5 rounded-xl border p-5">
      <div>
        <h2 className="font-medium">Кто вы</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          От этого зависят разделы кабинета и подсказки в полях. Публичная страница не меняется.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Сфера</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Сфера">
          {SPHERE_KEYS.map((key: Sphere) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={sphere === key}
              onClick={() => sphere !== key && save({ sphere: key })}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors hover:bg-muted",
                sphere === key && "border-primary bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              {SPHERES[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Цель</span>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Цель">
          {(Object.keys(GOALS) as Goal[]).map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={goal === key}
              onClick={() => goal !== key && save({ goal: key })}
              className={cn(
                "rounded-lg border p-3 text-left text-sm transition-colors hover:bg-muted/50",
                goal === key && "border-primary bg-muted/50 ring-1 ring-primary",
              )}
            >
              <span className="block font-medium">{GOALS[key].label}</span>
              <span className="text-xs text-muted-foreground">{GOALS[key].hint}</span>
            </button>
          ))}
        </div>
      </div>

      <details className="group">
        <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
          Разделы кабинета
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          {(Object.keys(SECTION_LABELS) as Section[]).map((section) => (
            <label key={section} className="flex items-center gap-3 text-sm">
              <Switch checked={visible.has(section)} onCheckedChange={(on) => toggle(section, on)} />
              {SECTION_LABELS[section]}
            </label>
          ))}
        </div>
      </details>
    </section>
  );
}
