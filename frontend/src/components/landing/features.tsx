import { CheckCheckIcon, FileTextIcon, GripVerticalIcon, QrCodeIcon } from "lucide-react";
import { exampleByKey } from "@/components/landing/examples-data";
import { Phone } from "@/components/landing/phone";
import type { ProfileViewData } from "@/components/profile-view";
import { profileDescription, profileTitle } from "@/lib/profile-text";
import { THEME_NAMES, THEMES } from "@/lib/themes";
import { cn } from "@/lib/utils";

function Card({ title, text, className, children }: { title: string; text: string; className?: string; children?: React.ReactNode }) {
  return (
    <article className={cn("glass reveal relative flex flex-col overflow-hidden rounded-[2rem] p-6 sm:p-7", className)}>
      <div className="relative flex-1">{children}</div>
      <h3 className="mt-6 font-display text-lg font-medium text-ink">{title}</h3>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-ink/65">{text}</p>
    </article>
  );
}

const BLOCK_ROWS = ["Шапка профиля", "Проекты", "Навыки", "Опыт работы", "Контакты"];

function BlocksVisual() {
  return (
    <div className="flex flex-col gap-2 pt-1" aria-hidden>
      {BLOCK_ROWS.map((label, i) => (
        <div
          key={label}
          className={cn(
            "flex h-11 items-center gap-3 rounded-2xl bg-white/75 px-3 text-sm text-ink shadow-[0_1px_2px_rgb(14_16_21/0.06)] ring-1 ring-ink/5",
            // One row is mid-drag
            i === 1 && "relative z-10 translate-x-5 -rotate-2 shadow-[0_18px_30px_-12px_rgb(14_16_21/0.35)] ring-signal/40",
            i === 3 && "opacity-45",
          )}
        >
          <GripVerticalIcon className="size-4 text-ink/35" />
          {label}
          {i === 3 && <span className="ml-auto text-xs text-ink/50">скрыт</span>}
          {i === 1 && <span className="ml-auto size-2 rounded-full bg-signal" />}
        </div>
      ))}
    </div>
  );
}

function ThemesVisual() {
  return (
    <div className="grid grid-cols-5 gap-2" aria-hidden>
      {THEME_NAMES.map((name) => {
        const [bg, accent] = THEMES[name].swatch;
        return (
          <div key={name} className="flex min-w-0 flex-col items-center gap-1.5">
            <span
              className="flex aspect-square w-full max-w-14 items-end justify-end rounded-2xl p-1.5 ring-1 ring-ink/10"
              style={{ background: bg }}
            >
              <span className="size-4 rounded-full" style={{ background: accent }} />
            </span>
            <span className="w-full truncate text-center text-[10px] text-ink/55">{THEMES[name].label}</span>
          </div>
        );
      })}
    </div>
  );
}

function PdfVisual() {
  return (
    <div className="relative mx-auto h-36 w-28 rotate-3 rounded-lg bg-white p-3 shadow-[0_18px_30px_-14px_rgb(14_16_21/0.35)] ring-1 ring-ink/5" aria-hidden>
      <div className="h-2 w-14 rounded-full bg-ink" />
      <div className="mt-1.5 h-1.5 w-10 rounded-full bg-ink/30" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="mt-3 flex flex-col gap-1">
          <div className="h-1.5 w-12 rounded-full bg-signal/70" />
          <div className="h-1 w-full rounded-full bg-ink/12" />
          <div className="h-1 w-4/5 rounded-full bg-ink/12" />
        </div>
      ))}
      <span className="absolute -right-3 -bottom-3 flex size-9 items-center justify-center rounded-xl bg-signal text-white shadow-lg">
        <FileTextIcon className="size-4" />
      </span>
    </div>
  );
}

const BARS = [32, 45, 40, 62, 55, 80, 100];
const DAYS = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];

function AnalyticsVisual() {
  return (
    <div className="flex h-36 items-end gap-2" aria-hidden>
      {BARS.map((h, i) => (
        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <div
            className={cn("w-full rounded-lg", i === BARS.length - 1 ? "bg-cobalt" : "bg-cobalt/20")}
            style={{ height: `${h}%` }}
          />
          <span className="text-[10px] text-ink/45">{DAYS[i]}</span>
        </div>
      ))}
    </div>
  );
}

function QrVisual() {
  return (
    <div className="flex h-36 items-center justify-center" aria-hidden>
      <div className="relative flex h-28 w-44 -rotate-3 flex-col justify-between rounded-xl bg-ink p-3 text-white shadow-[0_18px_30px_-14px_rgb(14_16_21/0.5)]">
        <div>
          <div className="text-xs font-medium">Вера Соколова</div>
          <div className="text-[10px] text-white/55">Продуктовый дизайнер</div>
        </div>
        <span className="font-mono text-[9px] text-white/55">myhub.site/@vera</span>
        <span className="absolute right-3 bottom-3 flex size-12 items-center justify-center rounded-lg bg-white text-ink">
          <QrCodeIcon className="size-9" strokeWidth={1.5} />
        </span>
      </div>
    </div>
  );
}

// The OG image is drawn at its real size (as app/u/[username]/opengraph-image.tsx does) and zoomed down
const OG_SIZE = { width: 1200, height: 630 };
const OG_PREVIEW_WIDTH = 252;

/** A miniature of the image crawlers get for a profile link. */
function OgImageMini({ profile }: { profile: ProfileViewData }) {
  const zoom = OG_PREVIEW_WIDTH / OG_SIZE.width;
  return (
    <div
      className="mt-2 overflow-hidden rounded-md ring-1 ring-ink/10"
      style={{ width: OG_PREVIEW_WIDTH, height: Math.round(OG_SIZE.height * zoom) }}
    >
      <div
        className="flex flex-col justify-between bg-linear-135 from-[#fafafa] to-[#ececec] p-[72px] font-sans text-[#171717]"
        style={{ ...OG_SIZE, zoom }}
      >
        <div className="flex items-center gap-10">
          {/* eslint-disable-next-line @next/next/no-img-element -- inline data URL of the example */}
          {profile.avatar && <img src={profile.avatar} alt="" className="size-[140px] rounded-full" />}
          <div className="flex flex-col gap-2">
            <div className="text-[64px] leading-[1.1] font-bold">{profile.display_name}</div>
            <div className="text-[34px] text-[#525252]">{profile.profession}</div>
          </div>
        </div>
        <div className="flex justify-between text-[28px] text-[#737373]">
          <div>myhub.site/@{profile.username}</div>
          <div className="font-bold text-[#171717]">MyHub</div>
        </div>
      </div>
    </div>
  );
}

/** The link sent in a chat, unfurled the way the dashboard's "Так ссылка выглядит в мессенджерах" shows it. */
function LinkPreviewVisual() {
  const { profile } = exampleByKey("designer");
  return (
    <div className="flex justify-end" aria-hidden>
      <div className="w-[284px] max-w-full rounded-2xl rounded-br-md bg-white p-2 shadow-[0_10px_24px_-14px_rgb(14_16_21/0.3)] ring-1 ring-ink/5">
        <p className="px-1.5 pt-0.5 text-sm text-ink">
          Вот моё портфолио <span className="text-[#2a78d6]">myhub.site/@{profile.username}</span>
        </p>
        <div className="mt-1.5 rounded-lg border-l-[3px] border-[#2a78d6] bg-[#2a78d6]/7 py-2 pr-2 pl-2.5">
          <p className="text-xs font-medium text-[#2a78d6]">MyHub</p>
          <p className="mt-0.5 text-[13px] leading-snug font-semibold text-ink">{profileTitle(profile)}</p>
          <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-ink/60">{profileDescription(profile)}</p>
          <OgImageMini profile={profile} />
        </div>
        <p className="mt-1 flex items-center justify-end gap-0.5 px-1 text-[10px] text-ink/40">
          12:04 <CheckCheckIcon className="size-3.5 text-[#2a78d6]" />
        </p>
      </div>
    </div>
  );
}

function LivePreviewVisual() {
  return (
    <div className="flex gap-3" aria-hidden>
      <div className="flex flex-1 flex-col gap-2 self-start rounded-2xl bg-white/70 p-3 ring-1 ring-ink/5">
        <span className="text-[11px] text-ink/50">Профессия</span>
        <span className="flex h-8 items-center rounded-lg px-2 text-xs text-ink ring-2 ring-cobalt/60">
          Продуктовый дизайнер
          <span className="ml-px h-3.5 w-px animate-pulse bg-ink" />
        </span>
        <span className="mt-1 text-[11px] text-ink/50">Город</span>
        <span className="flex h-8 items-center rounded-lg px-2 text-xs text-ink ring-1 ring-ink/10">Санкт-Петербург</span>
      </div>
      <Phone profile={exampleByKey("designer").profile} width={130} height={250} />
    </div>
  );
}

export function Features() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
      <Card
        className="lg:col-span-4"
        title="Страница из блоков"
        text="Шапка, ссылки, проекты, навыки, опыт, образование, языки, контакты и свободный текст. Блоки переставляются перетаскиванием, а ненужные можно скрыть, не удаляя."
      >
        <BlocksVisual />
      </Card>
      <Card
        className="lg:col-span-2"
        title="Пять тем оформления"
        text="Тема меняет только внешний вид. Тексты, ссылки и порядок блоков остаются как были."
      >
        <ThemesVisual />
      </Card>
      <Card
        className="lg:col-span-2"
        title="Резюме в PDF"
        text="Опыт, образование и языки из профиля складываются в PDF. Скачать его можно одной кнопкой в кабинете."
      >
        <PdfVisual />
      </Card>
      <Card
        className="lg:col-span-2"
        title="Статистика"
        text="Сколько человек открыли страницу и на какие ссылки нажимали, по дням и по каждой ссылке отдельно."
      >
        <AnalyticsVisual />
      </Card>
      <Card
        className="md:col-span-2 lg:col-span-2"
        title="QR-код страницы"
        text="Пригодится для визитки или последнего слайда доклада. Скачивается в PNG."
      >
        <QrVisual />
      </Card>
      <Card
        className="lg:col-span-3"
        title="Превью в мессенджерах"
        text="Когда вы отправляете ссылку в Telegram или Slack, собеседник сразу видит ваше фото, имя и профессию."
      >
        <LinkPreviewVisual />
      </Card>
      <Card
        className="lg:col-span-3"
        title="Результат виден сразу"
        text="Пока вы редактируете профиль, рядом показано, как страницу увидят гости."
      >
        <LivePreviewVisual />
      </Card>
    </div>
  );
}

