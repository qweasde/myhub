"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ActionIcon } from "@/components/profile-blocks";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ApiError, type Profile } from "@/lib/api";
import { ACTIONS, type Action, type Day, formatPhone, WORK_FORMATS, type WorkFormat } from "@/lib/contacts";
import { useProfile, useUpdateProfile } from "@/lib/queries";
import { cn } from "@/lib/utils";

const STATUS_HINTS = ["Принимаю запись", "Есть окна на этой неделе", "Запись на следующий месяц", "В отпуске"];
const DAYS = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];
const DEFAULT_DAY = { from: "10:00", to: "19:00" };

type Values = {
  status: string;
  phone: string;
  whatsapp: string;
  telegram: string;
  booking_url: string;
  contact_email: string;
  primary_action: Action | "";
  work_formats: WorkFormat[];
  address: string;
  address_note: string;
  visit_area: string;
  hours: Day[];
};

const toValues = (p: Profile): Values => ({
  status: p.status ?? "",
  phone: formatPhone(p.phone ?? ""),
  whatsapp: formatPhone(p.whatsapp ?? ""),
  telegram: p.telegram ?? "",
  booking_url: p.booking_url ?? "",
  contact_email: p.contact_email ?? "",
  primary_action: (p.primary_action as Action | "") ?? "",
  work_formats: p.work_formats ?? [],
  address: p.address ?? "",
  address_note: p.address_note ?? "",
  visit_area: p.visit_area ?? "",
  hours: p.hours?.length === 7 ? (p.hours as Day[]) : Array(7).fill(null),
});

export default function ContactsPage() {
  const { data: profile } = useProfile();
  return (
    <>
      <PageHeader
        title="Контакты"
        description="Как с вами связаться, где вы принимаете и когда работаете."
      />
      {profile ? <ContactsForm key={profile.username} profile={profile} /> : <Skeleton className="h-96 max-w-xl" />}
    </>
  );
}

function ContactsForm({ profile }: { profile: Profile }) {
  const update = useUpdateProfile();
  const [values, setValues] = useState<Values>(() => toValues(profile));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  // Channels that are filled in can be the main button
  const filled: Record<Action, boolean> = {
    whatsapp: !!values.whatsapp.trim(),
    telegram: !!values.telegram.trim(),
    phone: !!values.phone.trim(),
    booking: !!values.booking_url.trim(),
    email: !!values.contact_email.trim(),
  };

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const payload = { ...values };
    // A channel that was cleared can't stay the main button
    const keyOf: Record<Action, keyof Values> = {
      whatsapp: "whatsapp",
      telegram: "telegram",
      phone: "phone",
      booking: "booking_url",
      email: "contact_email",
    };
    if (payload.primary_action && !String(payload[keyOf[payload.primary_action]]).trim()) payload.primary_action = "";
    // Hours with no working day at all are stored as "not set"
    const hours = payload.hours.every((d) => d === null) ? [] : payload.hours;
    try {
      const saved = await update.mutateAsync({ ...payload, hours } as Partial<Profile>);
      setValues(toValues(saved));
      toast.success("Контакты сохранены");
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(error.fieldErrors);
        toast.error(error.message || "Проверьте поля");
      } else toast.error("Сервер недоступен");
    }
  }

  const text = (key: keyof Values, label: string, props: React.ComponentProps<typeof Input> = {}, hint?: string) => (
    <Field data-invalid={!!errors[key]}>
      <FieldLabel htmlFor={key}>{label}</FieldLabel>
      <Input
        id={key}
        value={values[key] as string}
        onChange={(e) => set(key, e.target.value as never)}
        aria-invalid={!!errors[key]}
        {...props}
      />
      {hint && !errors[key] && <FieldDescription>{hint}</FieldDescription>}
      {errors[key] && <FieldError>{errors[key]}</FieldError>}
    </Field>
  );

  return (
    <form onSubmit={save} noValidate className="flex max-w-xl flex-col gap-10">
      <Section title="Статус" description="Короткая строка под вашим именем с зелёной точкой.">
        {text("status", "Статус", { placeholder: "Принимаю запись", maxLength: 60 })}
        <div className="-mt-3 flex flex-wrap gap-1.5">
          {STATUS_HINTS.map((hint) => (
            <button
              key={hint}
              type="button"
              onClick={() => set("status", hint)}
              className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {hint}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Как с вами связаться" description="Заполните то, чем вы пользуетесь. Пустые способы не показываются.">
        {text("phone", "Телефон", { type: "tel", autoComplete: "tel", placeholder: "+7 999 123-45-67" })}
        <div className="flex flex-col gap-2">
          {text("whatsapp", "WhatsApp", { type: "tel", placeholder: "+7 999 123-45-67" })}
          {values.phone && values.whatsapp !== values.phone && (
            <button
              type="button"
              onClick={() => set("whatsapp", values.phone)}
              className="flex items-center gap-1.5 self-start text-xs text-muted-foreground hover:text-foreground"
            >
              <CopyIcon className="size-3" /> Тот же номер, что и телефон
            </button>
          )}
        </div>
        {text("telegram", "Telegram", { placeholder: "@username" })}
        {text(
          "booking_url",
          "Онлайн-запись",
          { type: "url", placeholder: "https://n123456.yclients.com" },
          "Ссылка на YClients, DIKIDI или другой сервис записи",
        )}
        {text("contact_email", "Email", { type: "email", placeholder: "you@example.com" })}
      </Section>

      <Section
        title="Главная кнопка"
        description="Самое заметное действие на странице: в шапке, в блоке «Связаться» и внизу экрана на телефоне."
      >
        <div role="radiogroup" aria-label="Главная кнопка" className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(ACTIONS) as Action[]).map((action) => {
            const active = values.primary_action === action;
            return (
              <button
                key={action}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={!filled[action]}
                onClick={() => set("primary_action", action)}
                className={cn(
                  "flex items-center gap-3 rounded-lg border p-3 text-left text-sm transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-45",
                  active && "border-primary bg-muted/50 ring-1 ring-primary",
                )}
              >
                <ActionIcon action={action} />
                <span className="flex-1">
                  <span className="block font-medium">{ACTIONS[action].button}</span>
                  {!filled[action] && <span className="text-xs text-muted-foreground">сначала заполните выше</span>}
                </span>
                {active && <CheckIcon className="size-4" aria-hidden />}
              </button>
            );
          })}
        </div>
        {!values.primary_action && (
          <FieldDescription>Не выбрано: первой будет онлайн-запись, затем WhatsApp, Telegram, звонок.</FieldDescription>
        )}
      </Section>

      <Section title="Где вы принимаете">
        <div className="flex flex-col gap-3">
          {(Object.keys(WORK_FORMATS) as WorkFormat[]).map((format) => (
            <label key={format} className="flex items-center gap-3 text-sm">
              <Switch
                checked={values.work_formats.includes(format)}
                onCheckedChange={(on) =>
                  set(
                    "work_formats",
                    on ? [...values.work_formats, format] : values.work_formats.filter((f) => f !== format),
                  )
                }
              />
              {WORK_FORMATS[format]}
            </label>
          ))}
        </div>
        {values.work_formats.includes("office") && (
          <>
            {text("address", "Адрес", { placeholder: "Москва, ул. Тверская, 12", maxLength: 200 })}
            {text("address_note", "Как найти", { placeholder: "м. Пушкинская, 3 этаж, кабинет 305", maxLength: 120 })}
          </>
        )}
        {values.work_formats.includes("visit") &&
          text("visit_area", "Куда выезжаете", { placeholder: "ЦАО, САО и ближнее Подмосковье", maxLength: 200 })}
      </Section>

      <Section title="Часы работы" description="Показываются в блоке «Адрес и часы». Одинаковые дни объединяются: «Пн–Пт 10:00–19:00».">
        <HoursEditor hours={values.hours} onChange={(hours) => set("hours", hours)} error={errors.hours} />
      </Section>

      <div className="sticky bottom-4 z-10">
        <Button type="submit" disabled={update.isPending} className="shadow-lg">
          {update.isPending ? "Сохраняем…" : "Сохранить"}
        </Button>
      </div>
    </form>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="font-medium">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      <FieldGroup>{children}</FieldGroup>
      <FieldSeparator className="mt-2" />
    </section>
  );
}

function HoursEditor({ hours, onChange, error }: { hours: Day[]; onChange: (hours: Day[]) => void; error?: string }) {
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
