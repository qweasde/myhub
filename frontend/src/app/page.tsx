import { ArrowDownIcon, PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthButton, AuthDialogProvider } from "@/components/landing/auth-dialog";
import { ClaimForm } from "@/components/landing/claim-form";
import { ForViewer, MemberActions } from "@/components/landing/viewer";
import { ExamplesGallery } from "@/components/landing/examples-gallery";
import { Features } from "@/components/landing/features";
import { HeroVisual } from "@/components/landing/hero-visual";
import { Logo } from "@/components/landing/logo";
import { NAV } from "@/components/landing/nav";
import { SiteHeader } from "@/components/landing/site-header";
import { btn } from "@/components/landing/styles";
import { LinkIcon } from "@/components/link-icon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "MyHub · личный сайт, который собирается из ваших данных" },
  description:
    "Опыт, проекты, навыки и ссылки на одной странице myhub.site/@имя. Пять тем, резюме в PDF, QR-код и статистика просмотров.",
};

function Blobs({ className, dark }: { className?: string; dark?: boolean }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div
        className="blob top-[-10%] left-[-8%] size-[38rem] bg-signal/55 [--blob-x:80px] [--blob-y:60px]"
        style={dark ? { opacity: 0.55 } : undefined}
      />
      <div className="blob top-[5%] right-[-12%] size-[34rem] bg-cobalt/45 [--blob-duration:26s] [--blob-x:-70px] [--blob-y:50px]" />
      <div
        className="blob bottom-[-15%] left-[30%] size-[30rem] bg-lime/70 [--blob-duration:30s] [--blob-x:60px] [--blob-y:-60px]"
        style={dark ? { opacity: 0.35 } : undefined}
      />
    </div>
  );
}

function SectionHeading({ eyebrow, title, text, dark }: { eyebrow: string; title: string; text?: React.ReactNode; dark?: boolean }) {
  return (
    <div className="reveal mx-auto flex max-w-2xl flex-col items-center gap-4 text-center">
      <span
        className={cn(
          "relative rounded-full px-3.5 py-1.5 text-xs font-medium tracking-wide uppercase",
          dark ? "glass-dark text-white/75" : "glass text-ink/70",
        )}
      >
        {eyebrow}
      </span>
      <h2
        className={cn(
          "font-display text-[clamp(1.9rem,4.2vw,3.1rem)] leading-[1.08] font-medium tracking-[-0.02em] text-balance",
          dark ? "text-white" : "text-ink",
        )}
      >
        {title}
      </h2>
      {text && <p className={cn("text-lg leading-relaxed text-pretty", dark ? "text-white/65" : "text-ink/65")}>{text}</p>}
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden pt-32 pb-16 sm:pt-40 xl:pb-24">
      <Blobs />
      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 xl:grid-cols-[1.05fr_1fr] xl:gap-6">
        <div className="flex flex-col items-center text-center xl:items-start xl:text-left">
          <span className="glass rise relative flex items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 text-sm text-ink/75">
            <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-medium text-lime">Новое</span>
            Резюме в PDF прямо из профиля
          </span>
          <h1 className="rise mt-6 font-display text-[clamp(2.3rem,5vw,3.9rem)] leading-[1.04] font-medium tracking-[-0.035em] text-balance text-ink [--delay:0.08s]">
            Личный сайт, который собирается из ваших данных
          </h1>
          <p className="rise mt-6 max-w-xl text-lg leading-relaxed text-pretty text-ink/70 [--delay:0.16s] sm:text-xl">
            Заполните профиль один раз: опыт, проекты, навыки и ссылки. MyHub соберёт из него страницу по адресу{" "}
            <span className="font-mono text-[0.9em] text-ink">myhub.site/@имя</span> и резюме в PDF.
          </p>
          <ForViewer
            guest={<ClaimForm className="rise mt-9 [--delay:0.24s]" />}
            member={<MemberActions className="mt-9 mb-6 justify-center xl:justify-start" />}
          />
          <div className="rise -mt-1 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-ink/60 [--delay:0.3s] xl:justify-start">
            <ForViewer guest={<span>Бесплатно, профиль можно заполнить потом</span>} member={null} />
            <a href="#examples" className="flex items-center gap-1 font-medium text-ink underline-offset-4 hover:underline">
              Посмотреть примеры <ArrowDownIcon className="size-3.5" />
            </a>
          </div>
        </div>
        <HeroVisual />
      </div>
    </section>
  );
}

const SCATTERED = [
  { icon: "github", label: "GitHub", pos: "top-[8%] left-[2%] -rotate-6" },
  { icon: "behance", label: "Behance", pos: "top-[26%] right-[0%] rotate-3" },
  { icon: "telegram", label: "Telegram", pos: "bottom-[8%] left-[10%] rotate-2" },
  { icon: "linkedin", label: "LinkedIn", pos: "bottom-[2%] right-[4%] -rotate-3" },
] as const;

function Problem() {
  return (
    <section className="relative px-4 py-20 sm:py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 lg:grid-cols-2">
        <div className="reveal flex flex-col gap-5">
          <h2 className="font-display text-[clamp(1.9rem,4.2vw,3.1rem)] leading-[1.08] font-medium tracking-[-0.02em] text-balance text-ink">
            Сейчас о вас рассказывают пять разных сайтов
          </h2>
          <p className="text-lg leading-relaxed text-ink/70">
            Код лежит на GitHub, резюме в PDF на Google Диске, работы на Behance, а написать вам можно в Telegram.
            Рекрутер или заказчик открывает всё это по очереди, если хватит терпения.
          </p>
          <p className="text-lg leading-relaxed text-ink/70">
            На MyHub это одна страница. Её адрес можно поставить в шапку Instagram, в подпись письма или напечатать на
            визитке.
          </p>
        </div>

        <div className="reveal relative h-80 sm:h-96" aria-hidden>
          <svg className="absolute inset-0 size-full" viewBox="0 0 400 300" preserveAspectRatio="none">
            {[
              [50, 40],
              [200, 12],
              [360, 95],
              [80, 262],
              [350, 272],
            ].map(([x, y], i) => (
              <path
                key={i}
                d={`M${x} ${y} Q ${(x + 200) / 2} ${y > 150 ? y - 20 : y + 20} 200 150`}
                fill="none"
                stroke="#0e1015"
                strokeOpacity="0.18"
                strokeWidth="1.5"
                strokeDasharray="4 6"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {SCATTERED.map((item) => (
            <span
              key={item.label}
              className={cn("glass absolute flex items-center gap-2 rounded-full px-4 py-2.5 text-sm text-ink", item.pos)}
            >
              <LinkIcon icon={item.icon} className="size-4" />
              {item.label}
            </span>
          ))}
          <span className="glass absolute top-0 left-1/2 flex -translate-x-1/2 rotate-2 items-center gap-2 rounded-full px-4 py-2.5 text-sm text-ink">
            <span className="rounded bg-signal px-1 text-[10px] font-semibold text-white">PDF</span>
            resume_final_v3.pdf
          </span>
          <span className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-ink px-5 py-3.5 font-mono text-sm text-white shadow-[0_20px_40px_-14px_rgb(14_16_21/0.6)]">
            <span className="size-2 rounded-full bg-lime" />
            myhub.site/@vera
          </span>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  {
    title: "Займите адрес",
    text: "Зарегистрируйтесь и выберите имя для ссылки вида myhub.site/@имя.",
  },
  {
    title: "Заполните профиль",
    text: "Добавьте фото, ссылки, проекты и опыт. Можно начать с пары блоков и дописать остальное позже.",
  },
  {
    title: "Опубликуйте",
    text: "Включите публикацию и отправьте ссылку. Снять страницу с публикации можно в любой момент.",
  },
];

const FAQ = [
  { q: "Сколько стоит MyHub?", a: "Сейчас все функции бесплатные." },
  { q: "Нужно ли уметь верстать?", a: "Нет. Вы заполняете поля, а за внешний вид отвечает выбранная тема." },
  {
    q: "Кто увидит мою страницу?",
    a: "Любой, у кого есть ссылка. Пока профиль не опубликован, по вашему адресу открывается страница «не найдено».",
  },
  {
    q: "Как получить резюме в PDF?",
    a: "Заполните раздел «Резюме» в кабинете и нажмите «Скачать PDF». В файл попадут опыт, образование и языки.",
  },
  {
    q: "Можно подключить свой домен или GitHub?",
    a: "Пока нет. Импорт проектов из GitHub и собственные домены есть в планах.",
  },
];

function Footer() {
  return (
    <footer className="relative border-t border-ink/10 px-4 pt-14 pb-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 md:flex-row md:justify-between">
        <div className="flex max-w-xs flex-col gap-3">
          <Logo />
          <p className="text-sm leading-relaxed text-ink/60">Личный сайт, который собирается из ваших данных.</p>
        </div>
        <div className="grid grid-cols-2 gap-10 text-sm sm:gap-16">
          <nav aria-label="Разделы лендинга" className="flex flex-col gap-3">
            <span className="font-medium text-ink">Продукт</span>
            {NAV.map((item) => (
              <a key={item.href} href={item.href} className="text-ink/60 hover:text-ink">
                {item.label}
              </a>
            ))}
          </nav>
          <nav aria-label="Аккаунт" className="flex flex-col gap-3">
            <span className="font-medium text-ink">Аккаунт</span>
            <Link href="/login" className="text-ink/60 hover:text-ink">
              Вход
            </Link>
            <Link href="/register" className="text-ink/60 hover:text-ink">
              Регистрация
            </Link>
            <Link href="/forgot-password" className="text-ink/60 hover:text-ink">
              Восстановить пароль
            </Link>
          </nav>
        </div>
      </div>
      <p className="mx-auto mt-12 max-w-6xl text-xs text-ink/45">© 2026 MyHub</p>
    </footer>
  );
}

export default function Home() {
  return (
    <AuthDialogProvider>
      <div className="landing grain relative flex flex-1 flex-col overflow-x-clip bg-paper text-ink">
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
        >
          К содержимому
        </a>
        <SiteHeader />

        <main id="main" className="flex-1">
          <Hero />
          <Problem />

          <section id="features" className="relative scroll-mt-24 px-4 py-20 sm:py-28">
            <Blobs className="opacity-50" />
            <div className="relative mx-auto flex max-w-6xl flex-col gap-14">
              <SectionHeading
                eyebrow="Возможности"
                title="Что умеет MyHub"
                text="Всё, что описано ниже, уже работает в кабинете."
              />
              <Features />
            </div>
          </section>

          <section id="examples" className="relative scroll-mt-16 overflow-hidden bg-ink py-20 sm:py-28">
            <Blobs dark className="opacity-60" />
            <div className="relative flex flex-col gap-12">
              <div className="px-4">
                <SectionHeading
                  dark
                  eyebrow="Примеры"
                  title="Как выглядят страницы на MyHub"
                  text={
                    <>
                      У этих людей разные задачи, но страницы собраны из тех же блоков и тем, что будут у вас.
                      <span className="hidden [@media(hover:hover)]:inline"> Наведите курсор на телефон, чтобы пролистать страницу.</span>
                    </>
                  }
                />
              </div>
              <ExamplesGallery />
            </div>
          </section>

          <section id="how" className="relative scroll-mt-24 px-4 py-20 sm:py-28">
            <div className="mx-auto flex max-w-6xl flex-col gap-14">
              <SectionHeading eyebrow="Как начать" title="Три шага до своей страницы" />
              <ol className="grid gap-4 md:grid-cols-3">
                {STEPS.map((step, i) => (
                  <li key={step.title} className="glass reveal relative flex flex-col gap-3 rounded-[2rem] p-7">
                    <span className="font-display text-5xl font-medium text-ink/15 tabular-nums">0{i + 1}</span>
                    <h3 className="mt-4 font-display text-xl font-medium text-ink">{step.title}</h3>
                    <p className="leading-relaxed text-ink/65">{step.text}</p>
                  </li>
                ))}
              </ol>
              <div className="reveal flex justify-center">
                <AuthButton mode="register" className={btn.primary}>
                  Попробовать
                </AuthButton>
              </div>
            </div>
          </section>

          <section id="faq" className="relative scroll-mt-24 px-4 pb-20 sm:pb-28">
            <div className="mx-auto flex max-w-3xl flex-col gap-12">
              <SectionHeading eyebrow="Вопросы" title="Частые вопросы" />
              <div className="flex flex-col gap-3">
                {FAQ.map((item) => (
                  <details key={item.q} className="faq-item glass reveal group relative rounded-3xl">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-3xl px-6 py-5 text-left font-medium text-ink outline-none focus-visible:ring-3 focus-visible:ring-cobalt/50 [&::-webkit-details-marker]:hidden">
                      {item.q}
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink/5 transition-transform duration-200 group-open:rotate-45">
                        <PlusIcon className="size-4" />
                      </span>
                    </summary>
                    <p className="px-6 pb-6 -mt-1 leading-relaxed text-ink/65">{item.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>

          <section className="px-4 pb-20 sm:pb-28">
            <div className="reveal relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-ink px-6 py-16 sm:px-12 sm:py-20">
              <Blobs dark className="opacity-70" />
              <div className="relative flex flex-col items-center gap-5 text-center">
                <h2 className="max-w-2xl font-display text-[clamp(1.9rem,4.2vw,3.1rem)] leading-[1.08] font-medium tracking-[-0.02em] text-balance text-white">
                  <ForViewer guest="Займите адрес, пока имя свободно" member="Сделайте страницу полнее" />
                </h2>
                <p className="max-w-xl text-lg text-white/65">
                  <ForViewer
                    guest="Регистрация занимает около минуты."
                    member="Подключите GitHub, загрузите резюме в PDF или попробуйте другой шаблон."
                  />
                </p>
                <ForViewer
                  guest={<ClaimForm dark className="mt-4" />}
                  member={<MemberActions dark className="mt-4 justify-center" />}
                />
              </div>
            </div>
          </section>
        </main>

        <Footer />
      </div>
    </AuthDialogProvider>
  );
}
