"use client";

import { CopyIcon } from "lucide-react";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { Day } from "@/lib/contacts";

const DAYS = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];
const DEFAULT_DAY = { from: "10:00", to: "19:00" };

export const NO_HOURS: Day[] = Array(7).fill(null);

/** Seven days, Monday first: a switch for working days and from/to times. */
export function HoursEditor({ hours, onChange, error }: { hours: Day[]; onChange: (hours: Day[]) => void; error?: string }) {
  const setDay = (i: number, day: Day) => onChange(hours.map((d, j) => (j === i ? day : d)));
  const monday = hours[0];

  return (
    <div className="flex flex-col gap-2">
      {DAYS.map((name, i) => {
        const day = hours[i];
        return (
          <div key={name} className="flex flex-wrap items-center gap-3">
            <label className="flex w-40 items-center gap-3 text-sm">
              <Switch checked={!!day} onCheckedChange={(on) => setDay(i, on ? (hours[i - 1] ?? monday ?? DEFAULT_DAY) : null)} />
              {name}
            </label>
            {day ? (
              <div className="flex items-center gap-2">
                <Input
                  type="time"
                  aria-label={`${name}, начало`}
                  value={day.from}
                  onChange={(e) => setDay(i, { ...day, from: e.target.value })}
                  className="w-28"
                />
                <span className="text-muted-foreground">—</span>
                <Input
                  type="time"
                  aria-label={`${name}, конец`}
                  value={day.to}
                  onChange={(e) => setDay(i, { ...day, to: e.target.value })}
                  className="w-28"
                />
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">выходной</span>
            )}
          </div>
        );
      })}
      {monday && (
        <button
          type="button"
          onClick={() => onChange(hours.map((d, i) => (i < 5 ? monday : d)))}
          className="mt-1 flex items-center gap-1.5 self-start text-xs text-muted-foreground hover:text-foreground"
        >
          <CopyIcon className="size-3" /> Как в понедельник на все будни
        </button>
      )}
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}
