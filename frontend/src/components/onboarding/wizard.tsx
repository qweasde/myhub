"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, EyeIcon, LockIcon, PlusIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { applyAuthErrors } from "@/components/auth/form-errors";
import { TextField } from "@/components/form-fields";
import { HoursEditor } from "@/components/hours-editor";
import { Logo } from "@/components/landing/logo";
import { Phone } from "@/components/landing/phone";
import type { PreviewFocus } from "@/components/landing/phone-scroller";
import { ActionIcon } from "@/components/profile-blocks";
import type { ProfileViewData } from "@/components/profile-view";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { FieldDescription, FieldError, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError, json } from "@/lib/api";
import { auth, AuthError } from "@/lib/auth";
import { ACTIONS, type Action, type Day, WORK_FORMATS, type WorkFormat } from "@/lib/contacts";
import {
  clearDraft,
  EMPTY_DRAFT,
  completeness,
  type Draft,
  type DraftService,
  loadDraft,
  saveDraft,
  servicesFromPresets,
  toPayload,
  toPreview,
} from "@/lib/onboarding";
import { useUsernameCheck } from "@/lib/queries";
import { useMe, useRefreshMe } from "@/lib/session";
import { GOALS, type Goal, SPHERE_KEYS, SPHERES, type Sphere } from "@/lib/spheres";
import { THEME_NAMES, type ThemeName, THEMES } from "@/lib/themes";
import { cn } from "@/lib/utils";

type Step = "account" | "goal" | "sphere" | "profession" | "formats" | "contact" | "services" | "about" | "finish";

const WEEKDAYS = (from: string, to: string): Day[] => [...Array(5).fill({ from, to }), null, null];
const HOUR_PRESETS: { label: string; hours: Day[] }[] = [
  { label: "Будни 10–19", hours: WEEKDAYS("10:00", "19:00") },
  { label: "Будни 9–18", hours: WEEKDAYS("09:00", "18:00") },
  { label: "Каждый день 10–20", hours: Array(7).fill({ from: "10:00", to: "20:00" }) },
  { label: "Сбросить", hours: Array(7).fill(null) },
];

const PREVIEW_HINTS = {
  services: "Здесь будет прайс: отметьте услуги на шаге «Услуги и цены»",
  location: "Где и когда вы принимаете",
  reviews: "Отзывы клиентов — соберёте по ссылке после регистрации",
  contact: "Кнопки связи: WhatsApp, Telegram, звонок",
  links: "Соцсети — добавите после регистрации",
  projects: "Фото работ — добавите после регистрации",
  experience: "Опыт работы — добавите после регистрации",
  education: "Образование — добавите после регистрации",
  skills: "Навыки — добавите после регистрации",
  languages: "Языки — добавите после регистрации",
  github: "GitHub — подключите после регистрации",
  text: "Текст о себе — добавите после регистрации",
};

// Which preview block shows an answer: editing it, or opening its step, brings the block into view
type BlockType = ProfileViewData["blocks"][number]["type"];
const FIELD_BLOCK: Partial<Record<keyof Draft, BlockType>> = {
  displayName: "profile",
  username: "profile",
  profession: "profile",
  location: "profile",
  bio: "profile",
  channel: "profile", // the main button is in the header
  contact: "profile",
  workFormats: "location",
  address: "location",
  visitArea: "location",
  hours: "location",
  services: "services",
  theme: "profile",
};
const STEP_BLOCK: Partial<Record<Step, BlockType>> = {
  account: "profile",
  profession: "profile",
  contact: "profile",
  formats: "location",
  services: "services",
  about: "profile",
};

const CHANNELS: Exclude<Action, "email">[] = ["whatsapp", "telegram", "phone", "booking"];

function contactError(channel: Draft["channel"], value: string): string | null {
  const v = value.trim();
  if (!channel || !v) return "Укажите, как с вами связаться";
  if (channel === "whatsapp" || channel === "phone") {
    const digits = v.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15 ? null : "Введите номер полностью, например +7 999 123-45-67";
  }
  if (channel === "telegram") {
    return /^@?[A-Za-z0-9_]{4,32}$/.test(v.replace(/^(https?:\/\/)?t\.me\//, "")) ? null : "Например, @anna_cosmo";
  }
  return /^https?:\/\/\S+\.\S+/.test(v) ? null : "Ссылка должна начинаться с https://";
}

const noop = () => () => {};

/** The draft lives in localStorage, which the server render can't see: render on the client only. */
export function OnboardingWizard() {
  const params = useSearchParams();
  const router = useRouter();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const { data: me } = useMe();
  // The survey runs once per account: after it, the page is edited in the dashboard
  const onboarded = !!me?.onboarded;
  useEffect(() => {
    if (onboarded) router.replace("/dashboard");
  }, [onboarded, router]);
  // `me` is undefined while loading (null for a guest): don't flash the survey before redirecting
  if (!mounted || me === undefined || onboarded) return <div className="min-h-dvh bg-paper" />;
  const saved = loadDraft();
  const username = params.get("username");
  return <Wizard initial={username ? { ...saved, username } : saved} />;
}

function Wizard({ initial }: { initial: Draft }) {
  const router = useRouter();
  const refreshMe = useRefreshMe();
  const { data: me } = useMe();
  const [draft, setDraft] = useState<Draft>(initial);
  const [step, setStep] = useState<Step>("account");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [focusType, setFocusType] = useState<{ type: BlockType; nonce: number } | null>(null);

  // A reload or a detour to the landing page keeps the answers
  useEffect(() => saveDraft(draft), [draft]);

  const focusBlock = (type: BlockType | undefined) => {
    if (type) setFocusType((f) => ({ type, nonce: (f?.nonce ?? 0) + 1 }));
  };
  const set = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    focusBlock((Object.keys(patch) as (keyof Draft)[]).map((key) => FIELD_BLOCK[key]).find(Boolean));
  };
  const openStep = (next: Step) => {
    setStep(next);
    focusBlock(STEP_BLOCK[next]);
  };

  const steps: Step[] =
    draft.goal === "job"
      ? ["account", "goal", "sphere", "profession", "contact", "about", "finish"]
      : ["account", "goal", "sphere", "profession", "formats", "contact", "services", "about", "finish"];
  const index = steps.indexOf(step);
  const go = (delta: number) => {
    const next = steps[Math.min(Math.max(index + delta, 0), steps.length - 1)];
    // Entering the price list: build it for the current specialty (once per specialty)
    if (next === "services" && draft.sphere && draft.servicesFor !== draft.profession) {
      set({ services: servicesFromPresets(draft.sphere, draft.profession), servicesFor: draft.profession });
    }
    openStep(next);
    window.scrollTo({ top: 0 });
  };

  // The address must be valid and not taken; a check that has not answered yet does not block
  const usernameCheck = useUsernameCheck(draft.username);
  const accountReady =
    !!draft.displayName.trim() && /^[a-zA-Z0-9_]{3,32}$/.test(draft.username) && usernameCheck?.available !== false;

  const preview = useMemo(() => toPreview(draft, draft.username || me?.username || ""), [draft, me]);
  const focusId = focusType && preview.blocks.find((b) => b.type === focusType.type)?.id;
  const focus: PreviewFocus = focusId ? { id: focusId, nonce: focusType.nonce } : null;

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip bg-paper text-ink">
      <Backdrop />
      <header className="flex items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" aria-label="MyHub, на главную">
          <Logo />
        </Link>
        {!me && (
          <Link href="/login" className="rounded-full px-4 py-2 text-sm text-ink/70 hover:bg-white/70 hover:text-ink">
            Уже есть аккаунт? Войти
          </Link>
        )}
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-start gap-10 px-4 pt-2 pb-28 lg:grid-cols-[minmax(0,36rem)_auto] lg:justify-center lg:gap-14 lg:pt-6 lg:pb-16 xl:gap-20">
        <div className="flex flex-col gap-6">
          <div className="glass relative flex flex-col gap-8 rounded-[2rem] p-4 sm:p-8">
            {/* Progress */}
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-ink/55">
                  Шаг {index + 1} из {steps.length}
                </span>
                {/* The answers are kept in the browser: a way out for a shared device or a second try */}
                {JSON.stringify(draft) !== JSON.stringify(EMPTY_DRAFT) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!confirm("Стереть ответы и начать заново?")) return;
                      clearDraft();
                      setDraft(EMPTY_DRAFT);
                      setStep("account");
                      setFocusType(null);
                    }}
                    className="text-sm text-ink/45 hover:text-ink"
                  >
                    Начать заново
                  </button>
                )}
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-ink/8" role="progressbar" aria-valuenow={index + 1} aria-valuemin={1} aria-valuemax={steps.length}>
                <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
              </div>
            </div>

            {(
              <div key={step} className="flex animate-in flex-col gap-6 duration-300 fade-in-0 slide-in-from-bottom-2">
                {step === "account" && <AccountStep draft={draft} set={set} />}
                {step === "goal" && <GoalStep draft={draft} onPick={(goal) => { set({ goal }); openStep("sphere"); }} />}
                {step === "sphere" && (
                  <SphereStep
                    draft={draft}
                    onPick={(sphere) => {
                      set({ sphere, ...(sphere !== draft.sphere ? { profession: "", servicesFor: "" } : {}) });
                      openStep("profession");
                    }}
                  />
                )}
                {step === "profession" && <ProfessionStep draft={draft} set={set} />}
                {step === "formats" && <FormatsStep draft={draft} set={set} />}
                {step === "contact" && <ContactStep draft={draft} set={set} />}
                {step === "services" && <ServicesStep draft={draft} set={set} />}
                {step === "about" && <AboutStep draft={draft} set={set} />}
                {step === "finish" && (
                  <FinishStep
                    draft={draft}
                    signedIn={!!me}
                    onEditAddress={() => openStep("account")}
                    onDone={() => {
                      clearDraft();
                      void refreshMe(); // now onboarded: /start sends to the dashboard from here on
                      router.replace("/dashboard");
                    }}
                  />
                )}
              </div>
            )}

            {step !== "goal" && step !== "sphere" && step !== "finish" && (
              <Nav
                onBack={step === "account" ? undefined : () => go(-1)}
                onNext={() => go(1)}
                nextDisabled={
                  (step === "account" && !accountReady) ||
                  (step === "profession" && !draft.profession.trim()) ||
                  (step === "contact" && draft.goal !== "job" && !!contactError(draft.channel, draft.contact))
                }
                skippable={step === "formats" || step === "services" || step === "about" || (step === "contact" && draft.goal === "job")}
              />
            )}
            {(step === "goal" || step === "sphere" || step === "finish") && (
              <button type="button" onClick={() => go(-1)} className="flex items-center gap-1.5 self-start text-sm text-ink/60 hover:text-ink">
                <ArrowLeftIcon className="size-4" /> Назад
              </button>
            )}
          </div>
          {step !== "finish" && <NextUp username={draft.username} />}
        </div>

        {/* Live preview: beside the questions on desktop, behind a button on phones */}
        <aside className="hidden lg:block" aria-label="Превью страницы">
          <div className="sticky top-6 flex flex-col items-center gap-3">
            <div className="relative">
              {/* Halo: the preview is what the questions build */}
              <div aria-hidden className="absolute -inset-10 -z-10 rounded-full bg-cobalt/25 blur-3xl" />
              <Phone profile={preview} width={300} height={600} hints={PREVIEW_HINTS} scrollable focus={focus} />
            </div>
            <PreviewNote />
          </div>
        </aside>
      </main>

      <button
        type="button"
        onClick={() => setPreviewOpen(true)}
        className="fixed inset-x-4 bottom-4 z-30 flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-sm font-medium text-white shadow-lg lg:hidden"
      >
        <EyeIcon className="size-4" /> Ваша страница
      </button>
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="flex max-h-[95vh] flex-col items-center gap-3 overflow-y-auto bg-paper p-4 sm:max-w-sm">
          <DialogTitle className="sr-only">Превью страницы</DialogTitle>
          <Phone profile={preview} width={280} height={560} hints={PREVIEW_HINTS} scrollable focus={focus} />
          <PreviewNote />
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Slowly drifting color blobs (as on the landing page) that the glass card blurs */
function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="blob top-[-12%] left-[-10%] size-[34rem] bg-lime/60 [--blob-x:70px] [--blob-y:50px]" />
      <div className="blob top-[10%] right-[-12%] size-[30rem] bg-cobalt/30 [--blob-duration:26s] [--blob-x:-60px] [--blob-y:40px]" />
      <div className="blob bottom-[-18%] left-[25%] size-[28rem] bg-signal/25 [--blob-duration:30s] [--blob-x:50px] [--blob-y:-50px]" />
    </div>
  );
}

/** What the page gives after sign-up: only things that exist in the dashboard */
function NextUp({ username }: { username: string }) {
  const items = [
    <>
      Ссылка <span className="font-mono text-ink/80">myhub.site/@{username || "имя"}</span> для соцсетей и мессенджеров
    </>,
    "QR-код страницы для визиток и печати",
    "Статистика: сколько человек открыли страницу и куда нажимали",
  ];
  return (
    <section className="px-2 text-sm text-ink/60" aria-label="Что будет после регистрации">
      <h2 className="mb-2 text-xs font-medium tracking-wide text-ink/45 uppercase">Что будет дальше</h2>
      <ul className="flex flex-col gap-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2">
            <CheckIcon className="mt-0.5 size-4 shrink-0 text-ink/40" aria-hidden />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PreviewNote() {
  return (
    <p className="max-w-[300px] text-center text-xs text-ink/50">
      Так увидят страницу клиенты. Фото, работы и остальное добавите после регистрации.
    </p>
  );
}

// --- Steps ------------------------------------------------------------------------------

function Question({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="font-display text-[clamp(1.6rem,4vw,2.3rem)] leading-tight font-medium tracking-[-0.02em] text-balance">{title}</h1>
      {hint && <p className="text-ink/60">{hint}</p>}
    </div>
  );
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-ink/10 bg-white/70 p-4 text-left transition-colors outline-none hover:border-ink/30 hover:bg-white focus-visible:ring-3 focus-visible:ring-cobalt/40",
        active && "border-ink bg-white ring-1 ring-ink",
      )}
    >
      <span className="flex-1">{children}</span>
      {active && <CheckIcon className="size-4 shrink-0" aria-hidden />}
    </button>
  );
}

function AccountStep({ draft, set }: { draft: Draft; set: (p: Partial<Draft>) => void }) {
  const check = useUsernameCheck(draft.username);
  const valid = /^[a-zA-Z0-9_]{3,32}$/.test(draft.username);
  return (
    <>
      <Question title="Как вас зовут?" hint="Имя будет крупно вверху страницы, а адрес станет её ссылкой." />
      <div className="flex flex-col gap-3">
        <Input
          autoFocus
          value={draft.displayName}
          onChange={(e) => set({ displayName: e.target.value.slice(0, 80) })}
          placeholder="Имя и фамилия"
          autoComplete="name"
          className="h-12 rounded-xl bg-white text-base"
          aria-label="Имя и фамилия"
        />
        <div className="flex flex-col gap-1.5">
          <div className="flex h-12 items-center rounded-xl border border-input bg-white pl-3 focus-within:ring-3 focus-within:ring-ring/50">
            <span className="font-mono text-sm text-ink/50 select-none">myhub.site/@</span>
            <input
              value={draft.username}
              onChange={(e) => set({ username: e.target.value.replace(/\s/g, "").slice(0, 32) })}
              placeholder="ваше_имя"
              autoCapitalize="none"
              spellCheck={false}
              className="h-full min-w-0 flex-1 bg-transparent pr-3 font-mono text-base outline-none"
              aria-label="Адрес страницы"
            />
          </div>
          <p className="min-h-5 text-sm" aria-live="polite">
            {draft.username && !valid ? (
              <span className="text-destructive">От 3 до 32 символов: латинские буквы, цифры и _</span>
            ) : check ? (
              check.available ? (
                <span className="flex items-center gap-1.5 text-emerald-700">
                  <CheckIcon className="size-4" /> Адрес свободен
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-destructive">
                  <XIcon className="size-4" /> {check.reason}
                </span>
              )
            ) : null}
          </p>
        </div>
      </div>
      <ThemePicker value={draft.theme} onChange={(theme) => set({ theme })} />
    </>
  );
}

// Three to start with; the others are a surprise waiting in the dashboard
const STARTER_THEMES: ThemeName[] = ["minimal", "portfolio", "dark"];
const HIDDEN_THEMES = THEME_NAMES.filter((name) => !STARTER_THEMES.includes(name));

function ThemePicker({ value, onChange }: { value: ThemeName | null; onChange: (theme: ThemeName | null) => void }) {
  const hiddenColors = HIDDEN_THEMES.flatMap((name) => THEMES[name].swatch).join(", ");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">Стиль страницы</span>
        <span className="text-xs text-ink/50">поменяете в любой момент</span>
      </div>
      <div role="radiogroup" aria-label="Стиль страницы" className="grid grid-cols-4 gap-2 sm:gap-3">
        {STARTER_THEMES.map((name) => {
          const [bg, accent] = THEMES[name].swatch;
          const active = value === name;
          return (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={active}
              // A second click returns to the automatic choice
              onClick={() => onChange(active ? null : name)}
              className="group flex min-w-0 flex-col items-center gap-1.5 rounded-2xl outline-none"
            >
              <span
                className={cn(
                  "flex aspect-[4/3] w-full items-end justify-end rounded-2xl p-2 ring-1 ring-ink/10 transition-[box-shadow,translate] group-hover:-translate-y-0.5 group-focus-visible:ring-3 group-focus-visible:ring-cobalt/40",
                  active && "ring-2 ring-ink ring-offset-2 ring-offset-white",
                )}
                style={{ background: bg }}
              >
                <span className="size-4 rounded-full" style={{ background: accent }} />
              </span>
              <span className={cn("w-full text-center text-[11px] sm:text-xs", active ? "font-medium text-ink" : "text-ink/60")}>
                {THEMES[name].label}
              </span>
            </button>
          );
        })}
        {/* The rest, blurred: their colors hint at them, names stay a secret */}
        <div className="flex min-w-0 flex-col items-center gap-1.5" title="Ещё темы откроются в личном кабинете">
          <span className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl ring-1 ring-ink/10">
            <span aria-hidden className="absolute -inset-2 scale-110 blur-md" style={{ background: `linear-gradient(135deg, ${hiddenColors})` }} />
            <LockIcon className="relative size-5 text-white drop-shadow" aria-hidden />
          </span>
          <span className="w-full text-center text-[11px] text-ink/60 sm:text-xs">остальные в кабинете</span>
        </div>
      </div>
    </div>
  );
}

function GoalStep({ draft, onPick }: { draft: Draft; onPick: (goal: Goal) => void }) {
  return (
    <>
      <Question title="Для чего вам страница?" hint="Подстроим под это разделы и подсказки. Поменять можно в любой момент." />
      <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(GOALS) as Goal[]).map((goal) => (
          <Choice key={goal} active={draft.goal === goal} onClick={() => onPick(goal)}>
            <span className="block font-medium">{GOALS[goal].label}</span>
            <span className="text-sm text-ink/55">{GOALS[goal].hint}</span>
          </Choice>
        ))}
      </div>
    </>
  );
}

function SphereStep({ draft, onPick }: { draft: Draft; onPick: (sphere: Sphere) => void }) {
  return (
    <>
      <Question title="В какой сфере вы работаете?" />
      <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
        {SPHERE_KEYS.map((sphere) => (
          <Choice key={sphere} active={draft.sphere === sphere} onClick={() => onPick(sphere)}>
            <span className="block font-medium">{SPHERES[sphere].label}</span>
            <span className="text-sm text-ink/55">{SPHERES[sphere].hint}</span>
          </Choice>
        ))}
      </div>
    </>
  );
}

function ProfessionStep({ draft, set }: { draft: Draft; set: (p: Partial<Draft>) => void }) {
  const suggestions = draft.sphere ? SPHERES[draft.sphere].specialties : [];
  return (
    <>
      <Question title="Ваша специальность" hint="Так она будет написана под вашим именем." />
      <Input
        autoFocus
        value={draft.profession}
        onChange={(e) => set({ profession: e.target.value.slice(0, 80) })}
        placeholder="Например, косметолог-эстетист"
        className="h-12 rounded-xl bg-white text-base"
        aria-label="Специальность"
      />
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => set({ profession: s })}
              className={cn(
                "rounded-full border border-ink/15 bg-white/60 px-3 py-1.5 text-sm hover:bg-white",
                draft.profession === s && "border-ink bg-white",
              )}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function FormatsStep({ draft, set }: { draft: Draft; set: (p: Partial<Draft>) => void }) {
  const toggle = (f: WorkFormat) =>
    set({ workFormats: draft.workFormats.includes(f) ? draft.workFormats.filter((x) => x !== f) : [...draft.workFormats, f] });
  return (
    <>
      <Question title="Где и когда вы принимаете?" hint="Форматов можно выбрать несколько." />
      <div className="grid gap-3">
        {(Object.keys(WORK_FORMATS) as WorkFormat[]).map((f) => (
          <Choice key={f} active={draft.workFormats.includes(f)} onClick={() => toggle(f)}>
            <span className="font-medium">{WORK_FORMATS[f]}</span>
          </Choice>
        ))}
      </div>
      {draft.workFormats.includes("office") && (
        <Input
          value={draft.address}
          onChange={(e) => set({ address: e.target.value.slice(0, 200) })}
          placeholder="Адрес, например: Москва, ул. Тверская, 12"
          className="h-12 rounded-xl bg-white text-base"
          aria-label="Адрес"
        />
      )}
      {draft.workFormats.includes("visit") && (
        <Input
          value={draft.visitArea}
          onChange={(e) => set({ visitArea: e.target.value.slice(0, 200) })}
          placeholder="Куда выезжаете, например: ЦАО и САО"
          className="h-12 rounded-xl bg-white text-base"
          aria-label="Районы выезда"
        />
      )}
      <div className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white/70 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-medium">Часы работы</span>
          <span className="text-xs text-ink/50">необязательно</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {HOUR_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => set({ hours: preset.hours })}
              className="rounded-full border border-ink/15 bg-white px-3 py-1.5 text-sm hover:border-ink/40"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <HoursEditor hours={draft.hours} onChange={(hours) => set({ hours })} />
      </div>
    </>
  );
}

const CONTACT_PLACEHOLDER: Record<Exclude<Action, "email">, string> = {
  whatsapp: "+7 999 123-45-67",
  phone: "+7 999 123-45-67",
  telegram: "@username",
  booking: "https://n123456.yclients.com",
};

function ContactStep({ draft, set }: { draft: Draft; set: (p: Partial<Draft>) => void }) {
  const [touched, setTouched] = useState(false);
  const error = draft.channel ? contactError(draft.channel, draft.contact) : null;
  const telegram = draft.channel === "telegram";
  return (
    <>
      <Question
        title="Как с вами связаться?"
        hint={draft.goal === "job" ? "Это будет главная кнопка на странице. Можно пропустить." : "Это будет главная кнопка на странице: клиенты нажмут её, чтобы записаться."}
      />
      <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
        {CHANNELS.map((c) => (
          <Choice key={c} active={draft.channel === c} onClick={() => set({ channel: c, contact: draft.channel === c ? draft.contact : "" })}>
            <span className="flex items-center gap-2 font-medium">
              <ActionIcon action={c} /> {ACTIONS[c].label}
            </span>
          </Choice>
        ))}
      </div>
      {draft.channel && (
        <div className="flex flex-col gap-1.5">
          <div className="relative">
            {telegram && (
              <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-base text-ink/50">@</span>
            )}
            <Input
              autoFocus
              type={draft.channel === "booking" ? "url" : telegram ? "text" : "tel"}
              value={draft.contact}
              // Telegram: "@" is part of the field, a pasted "@name" or t.me link becomes "name"
              onChange={(e) =>
                set({
                  contact: telegram
                    ? e.target.value.replace(/^(https?:\/\/)?(t\.me\/|telegram\.me\/)|@/gi, "")
                    : e.target.value,
                })
              }
              onBlur={() => setTouched(true)}
              placeholder={telegram ? "username" : CONTACT_PLACEHOLDER[draft.channel]}
              autoCapitalize={telegram ? "none" : undefined}
              spellCheck={telegram ? false : undefined}
              className={cn("h-12 rounded-xl bg-white text-base", telegram && "pl-8")}
              aria-label={ACTIONS[draft.channel].label}
              aria-invalid={touched && !!error}
            />
          </div>
          {touched && error ? (
            <FieldError>{error}</FieldError>
          ) : (
            draft.channel === "booking" && <FieldDescription>Ссылка на YClients, DIKIDI или другой сервис записи</FieldDescription>
          )}
        </div>
      )}
    </>
  );
}

function ServicesStep({ draft, set }: { draft: Draft; set: (p: Partial<Draft>) => void }) {
  const update = (i: number, patch: Partial<DraftService>) =>
    set({ services: draft.services.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const add = () =>
    set({ services: [...draft.services, { title: "", checked: true, price: "", priceType: "fixed" }] });

  return (
    <>
      <Question title="Ваши услуги и цены" hint="Отметьте, что вы делаете, и впишите свои цены. Названия можно поправить, остальное добавите в кабинете." />
      <ul className="flex flex-col gap-2">
        {draft.services.map((s, i) => (
          <li key={i} className={cn("flex flex-col gap-2 rounded-2xl border border-ink/10 bg-white/70 p-3", !s.checked && "opacity-55")}>
            <label className="flex flex-1 items-center gap-3">
              <input
                type="checkbox"
                checked={s.checked}
                onChange={(e) => update(i, { checked: e.target.checked })}
                className="size-4 shrink-0 accent-ink"
                aria-label={`Оказываю: ${s.title || "новая услуга"}`}
              />
              <input
                value={s.title}
                onChange={(e) => update(i, { title: e.target.value.slice(0, 100) })}
                placeholder="Название услуги"
                className="min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:text-ink/35"
                aria-label="Название услуги"
              />
            </label>
            {/* Price and time on their own line under the title: the row never overflows */}
            <div className="flex flex-wrap items-center gap-2 pl-7">
              <button
                type="button"
                onClick={() => update(i, { priceType: s.priceType === "from" ? "fixed" : "from" })}
                disabled={s.priceType === "negotiable"}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs disabled:opacity-40",
                  s.priceType === "from" ? "border-ink bg-ink text-white" : "border-ink/15 text-ink/60",
                )}
              >
                от
              </button>
              {s.priceType === "negotiable" ? (
                <span className="w-28 text-sm text-ink/60">по договорённости</span>
              ) : (
                <div className="relative w-28">
                  <input
                    inputMode="numeric"
                    value={s.price}
                    // Up to 99 999 999 ₽: the server's limit is 100 million
                    onChange={(e) => update(i, { price: e.target.value.replace(/\D/g, "").slice(0, 8), checked: true })}
                    placeholder={s.hint !== undefined ? String(s.hint) : "Цена"}
                    className="h-9 w-full rounded-lg border border-ink/15 bg-white pr-6 pl-2.5 text-right text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-cobalt/40"
                    aria-label={`Цена: ${s.title}`}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-sm text-ink/45">₽</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => update(i, { priceType: s.priceType === "negotiable" ? "fixed" : "negotiable" })}
                className="text-xs text-ink/50 hover:text-ink"
              >
                {s.priceType === "negotiable" ? "указать" : "договорная"}
              </button>
              <div className="relative w-20">
                <input
                  inputMode="numeric"
                  value={s.duration ?? ""}
                  onChange={(e) => {
                    // At most a day (1440 min), as the server allows
                    const minutes = e.target.value.replace(/\D/g, "").slice(0, 4);
                    update(i, { duration: minutes ? Math.min(Number(minutes), 24 * 60) : undefined });
                  }}
                  placeholder="время"
                  className="h-9 w-full rounded-lg border border-ink/15 bg-white pr-8 pl-2.5 text-right text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-cobalt/40"
                  aria-label={`Длительность в минутах: ${s.title}`}
                />
                <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-ink/45">мин</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" onClick={add} className="flex items-center gap-1.5 self-start text-sm font-medium text-ink/70 hover:text-ink">
        <PlusIcon className="size-4" /> Добавить услугу
      </button>
      <p className="text-xs text-ink/50">Серые цифры — примерные цены для ориентира. На страницу попадут отмеченные услуги с вашей ценой; время в минутах можно не указывать.</p>
    </>
  );
}

function AboutStep({ draft, set }: { draft: Draft; set: (p: Partial<Draft>) => void }) {
  return (
    <>
      <Question title="Пара слов о вас" hint="Можно заполнить потом. Фото добавите после регистрации." />
      <div className="flex flex-col gap-3">
        <Input
          value={draft.location}
          onChange={(e) => set({ location: e.target.value.slice(0, 80) })}
          placeholder="Город"
          className="h-12 rounded-xl bg-white text-base"
          aria-label="Город"
        />
        <Textarea
          value={draft.bio}
          onChange={(e) => set({ bio: e.target.value.slice(0, 1000) })}
          placeholder="Например: 9 лет практики, работаю без боли и объясняю каждый шаг"
          rows={3}
          className="rounded-xl bg-white text-base"
          aria-label="О себе"
        />
      </div>
    </>
  );
}

function Nav({
  onBack,
  onNext,
  nextDisabled,
  skippable,
}: {
  onBack?: () => void;
  onNext: () => void;
  nextDisabled?: boolean;
  skippable?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      {onBack && (
        <Button variant="ghost" onClick={onBack} className="h-11 rounded-full px-4">
          <ArrowLeftIcon /> Назад
        </Button>
      )}
      <Button onClick={onNext} disabled={nextDisabled} className="h-11 rounded-full bg-ink px-6 text-white hover:bg-ink/85">
        Далее <ArrowRightIcon />
      </Button>
      {skippable && (
        <button type="button" onClick={onNext} className="ml-auto text-sm text-ink/55 hover:text-ink">
          Пропустить
        </button>
      )}
    </div>
  );
}

// --- Finish: sign up (or save for a signed-in user) -------------------------------------

const signupSchema = z.object({
  email: z.email("Введите корректный email"),
  password: z.string().min(8, "Минимум 8 символов"),
});
type SignupValues = z.infer<typeof signupSchema>;

/** True when the page is built. On failure the draft is kept, so the answers can be sent again. */
async function saveSurvey(draft: Draft): Promise<boolean> {
  try {
    await api("/me/onboarding", json("POST", toPayload(draft)));
    toast.success("Страница готова. Добавьте фото, и можно делиться ссылкой.");
    return true;
  } catch (error) {
    toast.error(
      error instanceof ApiError && error.status < 500
        ? `Не удалось сохранить ответы: ${error.message}`
        : "Не удалось сохранить ответы. Проверьте интернет и нажмите «Сохранить на мою страницу» ещё раз.",
    );
    return false;
  }
}

function FinishStep({
  draft,
  signedIn,
  onDone,
  onEditAddress,
}: {
  draft: Draft;
  signedIn: boolean;
  onDone: () => void;
  onEditAddress: () => void;
}) {
  const refreshMe = useRefreshMe();
  const percent = completeness(draft);
  const form = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { email: "", password: "" },
  });
  const username = draft.username.toLowerCase();
  const [saving, setSaving] = useState(false);
  const [addressError, setAddressError] = useState("");

  async function onSubmit({ email, password }: SignupValues) {
    try {
      await auth.signup(email, username, password);
      await refreshMe();
    } catch (error) {
      // The address can be taken by someone else since step 1: say so next to it
      const taken = error instanceof AuthError && error.errors.find((e) => e.param === "username");
      if (taken) setAddressError(taken.message);
      applyAuthErrors(error, form.setError, ["email", "password"]);
      return;
    }
    // The account exists now: on failure the step turns into "Сохранить на мою страницу" to retry
    if (await saveSurvey(draft)) onDone();
  }

  // Only what is really missing
  const later = [
    "Фото — с ним доверяют больше",
    draft.goal === "job" ? "Опыт работы и образование" : "Фото работ и дипломы",
    draft.goal === "job" ? "Навыки" : !draft.hours.some(Boolean) && "Часы работы",
    !draft.location.trim() && "Город",
  ].filter(Boolean) as string[];

  return (
    <>
      <Question title="Основа готова" hint={`Страница заполнена примерно на ${percent}%. Остальное добавите в кабинете.`} />
      <ul className="flex flex-col gap-1.5 text-sm text-ink/65">
        {later.map((item) => (
          <li key={item} className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-ink/30" aria-hidden /> После регистрации: {item.toLowerCase()}
          </li>
        ))}
      </ul>

      {signedIn ? (
        <Button
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            if (await saveSurvey(draft)) onDone();
            else setSaving(false);
          }}
          className="h-12 self-start rounded-full bg-ink px-6 text-white hover:bg-ink/85"
        >
          {saving ? "Сохраняем…" : "Сохранить на мою страницу"} <ArrowRightIcon />
        </Button>
      ) : (
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="flex flex-col gap-5 rounded-3xl border border-ink/10 bg-white/80 p-5 [&_[data-slot=input]]:h-11 [&_[data-slot=input]]:rounded-xl"
        >
          <p className="font-medium">Сохраните страницу: осталось создать аккаунт</p>
          <FieldGroup>
            <div className="flex flex-wrap items-center gap-x-2 text-sm">
              <span className="text-ink/60">Адрес:</span>
              <span className="font-mono">myhub.site/@{username}</span>
              <button type="button" onClick={onEditAddress} className="text-ink/60 underline-offset-4 hover:text-ink hover:underline">
                изменить
              </button>
              {addressError && (
                <span className="flex w-full items-center gap-1 text-destructive">
                  <XIcon className="size-3.5" /> {addressError}
                </span>
              )}
            </div>
            <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
            <TextField control={form.control} name="password" label="Пароль" type="password" autoComplete="new-password" />
            <FieldError errors={[form.formState.errors.root]} />
          </FieldGroup>
          <Button type="submit" disabled={form.formState.isSubmitting} className="h-12 rounded-full bg-ink text-white hover:bg-ink/85">
            {form.formState.isSubmitting ? "Создаём страницу…" : "Создать страницу"}
          </Button>
        </form>
      )}
    </>
  );
}
