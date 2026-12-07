// The public page, rendered from blocks. No hooks: used by the server-rendered /@username
// page and by the client-side live preview in the dashboard builder.
import { ExternalLinkIcon, MapPinIcon, PenLineIcon, StarIcon, UserRoundPlusIcon } from "lucide-react";
import NextLink from "next/link";
import { LinkIcon } from "@/components/link-icon";
import {
  ContactButtonsBlock,
  hasLocation,
  LocationBlock,
  PrimaryButton,
  ServicesBlock,
} from "@/components/profile-blocks";
import { StickyAction } from "@/components/sticky-action";
import { contactButtons } from "@/lib/contacts";
import type { Project, PublicGitHub, PublicProfile, PublicReview, ReviewStats } from "@/lib/api";
import { type AnyBlock, type BlockConfigs, blockTitle } from "@/lib/blocks";
import { formatRating, reviewDate, reviewsCount } from "@/lib/reviews";
import { customThemeStyle, THEME_FONTS, THEMES } from "@/lib/themes";
import { educationPeriod, experiencePeriod, LEVEL_LABELS } from "@/lib/resume";
import { displayUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

export type ProfileViewData = Omit<PublicProfile, "blocks"> & { blocks: AnyBlock[] };

type Props = {
  profile: ProfileViewData;
  /** Dashboard preview: show hints for blocks that have no data yet */
  preview?: boolean;
  /** Preview hints to use instead of the dashboard ones (the sign-up survey has no sections yet) */
  hints?: Partial<Record<AnyBlock["type"], string>>;
  className?: string;
};

type Theme = (typeof THEMES)[keyof typeof THEMES];

export function ProfileView({ profile, preview, hints, className }: Props) {
  const themeName = profile.theme ?? "minimal";
  const theme = THEMES[themeName];
  const custom = profile.theme_custom;
  const main = contactButtons(profile)[0];
  const sticky = !preview && main;
  return (
    <div
      data-profile-theme={themeName}
      data-buttons={custom?.buttons || undefined}
      style={customThemeStyle(custom)}
      className={cn(
        // A long word or link without spaces wraps instead of widening the page
        "bg-background text-foreground wrap-anywhere",
        theme.page,
        custom?.font ? THEME_FONTS[custom.font].className : theme.font,
        className,
      )}
    >
      <div className={cn("mx-auto flex w-full max-w-2xl flex-col gap-10 px-5 py-14", sticky && "max-sm:pb-32")}>
        {profile.blocks.map((block) =>
          preview ? (
            // Anchor for the builder: clicking a block there scrolls the preview here
            <div key={block.id} data-preview-block={block.id} className="preview-block">
              <BlockView block={block} profile={profile} preview={preview} hints={hints} theme={theme} />
            </div>
          ) : (
            <BlockView key={block.id} block={block} profile={profile} preview={preview} hints={hints} theme={theme} />
          ),
        )}
        <footer className="pt-6 text-center text-xs text-muted-foreground">
          Сделано на{" "}
          <NextLink href="/" className="hover:underline">
            MyHub
          </NextLink>
        </footer>
      </div>
      {sticky && <StickyAction button={main} />}
    </div>
  );
}

function BlockView({ block, profile, preview, hints, theme }: { block: AnyBlock; theme: Theme } & Props) {
  const hint = hints?.[block.type];
  switch (block.type) {
    case "profile":
      return <HeaderBlock profile={profile} theme={theme} />;
    case "links":
      return profile.links.length ? (
        <LinksBlock links={profile.links} config={block.config} theme={theme} />
      ) : (
        <Placeholder show={preview} hint={hint}>Нет видимых ссылок</Placeholder>
      );
    case "text":
      return block.config.body || block.config.title ? (
        <Section title={block.config.title} theme={theme}>
          <p className="whitespace-pre-line">{block.config.body}</p>
        </Section>
      ) : (
        <Placeholder show={preview} hint={hint}>Пустой текстовый блок: заполните его в настройках</Placeholder>
      );
    case "projects": {
      const projects = block.config.featured_only ? profile.projects.filter((p) => p.is_featured) : profile.projects;
      return projects.length ? (
        <Section title={blockTitle(block)} theme={theme}>
          <ProjectsGrid projects={projects} theme={theme} />
        </Section>
      ) : (
        <Placeholder show={preview} hint={hint}>
          {block.config.featured_only ? "Нет избранных проектов" : "Нет проектов"}
        </Placeholder>
      );
    }
    case "skills":
      return profile.skills.length ? (
        <Section title={blockTitle(block)} theme={theme}>
          <div className="flex flex-wrap gap-2">
            {profile.skills.map((skill) => (
              <span key={skill} className={cn("px-3 py-1 text-sm", theme.chip)}>
                {skill}
              </span>
            ))}
          </div>
        </Section>
      ) : (
        <Placeholder show={preview} hint={hint}>Нет навыков</Placeholder>
      );
    case "experience":
      return profile.experience.length ? (
        <Section title={blockTitle(block)} theme={theme}>
          <ol className="flex flex-col gap-6">
            {profile.experience.map((job) => (
              <li key={job.id} className="flex flex-col gap-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <h3 className="font-medium">{job.position}</h3>
                  <span className="text-sm text-muted-foreground">{experiencePeriod(job)}</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {[job.company, job.location].filter(Boolean).join(" · ")}
                </p>
                {job.description && <p className="mt-1 text-sm whitespace-pre-line">{job.description}</p>}
              </li>
            ))}
          </ol>
        </Section>
      ) : (
        <Placeholder show={preview} hint={hint}>Добавьте опыт работы в разделе «Резюме»</Placeholder>
      );
    case "education":
      return profile.education.length ? (
        <Section title={blockTitle(block)} theme={theme}>
          <ol className="flex flex-col gap-4">
            {profile.education.map((item) => (
              <li key={item.id} className="flex flex-col gap-0.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <h3 className="font-medium">{item.institution}</h3>
                  <span className="text-sm text-muted-foreground">{educationPeriod(item)}</span>
                </div>
                {(item.degree || item.field) && (
                  <p className="text-sm text-muted-foreground">{[item.degree, item.field].filter(Boolean).join(", ")}</p>
                )}
                {item.description && <p className="mt-1 text-sm whitespace-pre-line">{item.description}</p>}
              </li>
            ))}
          </ol>
        </Section>
      ) : (
        <Placeholder show={preview} hint={hint}>Добавьте образование в разделе «Резюме»</Placeholder>
      );
    case "languages":
      return profile.languages.length ? (
        <Section title={blockTitle(block)} theme={theme}>
          <ul className="flex flex-wrap gap-2">
            {profile.languages.map((lang) => (
              <li key={lang.id} className={cn("px-3 py-1 text-sm", theme.chip)}>
                {lang.name} <span className="text-muted-foreground">· {LEVEL_LABELS[lang.level]}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : (
        <Placeholder show={preview} hint={hint}>Добавьте языки в разделе «Резюме»</Placeholder>
      );
    case "github":
      return profile.github ? (
        <Section title={blockTitle(block)} theme={theme}>
          <GitHubBlock github={profile.github} theme={theme} />
        </Section>
      ) : (
        <Placeholder show={preview} hint={hint}>Подключите GitHub в разделе «Импорт»</Placeholder>
      );
    case "contact": {
      const buttons = contactButtons(profile);
      return buttons.length ? (
        <ContactButtonsBlock
          title={blockTitle(block)}
          text={block.config.text}
          buttons={buttons}
          theme={theme}
        />
      ) : (
        <Placeholder show={preview} hint={hint}>Добавьте телефон, WhatsApp или Telegram в разделе «Контакты»</Placeholder>
      );
    }
    case "services":
      return profile.services?.length ? (
        <Section title={blockTitle(block)} theme={theme}>
          <ServicesBlock services={profile.services} theme={theme} />
        </Section>
      ) : (
        <Placeholder show={preview} hint={hint}>Добавьте услуги и цены в разделе «Услуги»</Placeholder>
      );
    case "reviews":
      return profile.reviews?.length ? (
        <Section title={blockTitle(block)} theme={theme}>
          <ReviewsBlock reviews={profile.reviews} stats={profile.review_stats} username={profile.username} theme={theme} />
        </Section>
      ) : (
        <Placeholder show={preview} hint={hint}>Отзывов пока нет: отправьте клиентам ссылку из раздела «Отзывы»</Placeholder>
      );
    case "location":
      return hasLocation(profile) ? (
        <Section title={blockTitle(block)} theme={theme}>
          <LocationBlock profile={profile} theme={theme} />
        </Section>
      ) : (
        <Placeholder show={preview} hint={hint}>Укажите адрес или часы работы в разделе «Контакты»</Placeholder>
      );
  }
}

function Section({ title, theme, children }: { title?: string; theme: Theme; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      {title && <h2 className={theme.heading}>{title}</h2>}
      {children}
    </section>
  );
}

function Placeholder({ show, hint, children }: { show?: boolean; hint?: string; children: React.ReactNode }) {
  if (!show) return null;
  return (
    <div className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
      {hint ?? children}
    </div>
  );
}

function HeaderBlock({ profile, theme }: { profile: ProfileViewData; theme: Theme }) {
  const name = profile.display_name || `@${profile.username}`;
  const main = contactButtons(profile)[0];
  return (
    <header className="flex flex-col items-center gap-3 text-center">
      {profile.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element -- served straight from MinIO/S3
        <img src={profile.avatar} alt={name} className={cn("size-24 object-cover", theme.avatar)} />
      ) : (
        <div
          className={cn("flex size-24 items-center justify-center bg-muted text-3xl font-semibold uppercase", theme.avatar)}
        >
          {(profile.display_name || profile.username)[0]}
        </div>
      )}
      <div className="flex flex-col items-center gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
        {profile.profession && <p className="text-muted-foreground">{profile.profession}</p>}
        {profile.status && (
          <span className="mt-1 flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 [[data-profile-theme=dark]_&]:text-emerald-400 [[data-profile-theme=developer]_&]:text-emerald-400 [[data-profile-theme=creative]_&]:bg-white/90">
            <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
            {profile.status}
          </span>
        )}
      </div>
      {(profile.location || profile.website) && (
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {profile.location && (
            <span className="flex items-center gap-1">
              <MapPinIcon className="size-3.5" /> {profile.location}
            </span>
          )}
          {profile.website && (
            <a
              href={profile.website}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 hover:text-foreground"
            >
              <ExternalLinkIcon className="size-3.5" /> {displayUrl(profile.website)}
            </a>
          )}
        </div>
      )}
      {profile.bio && <p className="max-w-prose whitespace-pre-line">{profile.bio}</p>}
      {main && <PrimaryButton button={main} main className="mt-2 w-full max-w-xs" />}
      {(profile.phone || profile.whatsapp || profile.telegram || profile.contact_email) && (
        // A .vcf file: phones offer to add it to the contacts right away
        <a
          href={`/@${profile.username}/contact.vcf`}
          className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <UserRoundPlusIcon className="size-4" /> Сохранить контакт
        </a>
      )}
    </header>
  );
}

function LinksBlock({
  links,
  config,
  theme,
}: {
  links: ProfileViewData["links"];
  config: BlockConfigs["links"];
  theme: Theme;
}) {
  if (config.layout === "icons") {
    return (
      <nav className="flex flex-wrap justify-center gap-3">
        {links.map((link) => (
          <a
            key={link.id}
            href={link.url}
            target="_blank"
            rel="noreferrer"
            data-track-link={link.id}
            title={link.title}
            aria-label={link.title}
            data-shape
            className={cn("flex size-11 items-center justify-center transition-all", theme.iconLink)}
          >
            <LinkIcon icon={link.icon ?? "website"} className="size-5" />
          </a>
        ))}
      </nav>
    );
  }
  return (
    <nav className="flex flex-col gap-2">
      {links.map((link) => (
        <a
          key={link.id}
          href={link.url}
          target="_blank"
          rel="noreferrer"
          data-track-link={link.id}
          data-shape
          className={cn("flex items-center gap-3 px-4 py-3 font-medium transition-all", theme.link)}
        >
          <LinkIcon icon={link.icon ?? "website"} />
          <span className="flex-1">{link.title}</span>
        </a>
      ))}
    </nav>
  );
}

function ProjectsGrid({ projects, theme }: { projects: Project[]; theme: Theme }) {
  return (
    <div className={cn("grid gap-4", projects.length > 1 && "sm:grid-cols-2")}>
      {projects.map((project) => (
        <article key={project.id} className={cn("flex flex-col overflow-hidden", theme.card)}>
          {project.image && (
            // eslint-disable-next-line @next/next/no-img-element -- served straight from MinIO/S3
            <img src={project.image} alt="" className="aspect-video w-full object-cover" />
          )}
          <div className="flex flex-1 flex-col gap-2 p-4">
            <h3 className="flex items-center gap-1.5 font-medium">
              {project.title}
              {project.is_featured && <StarIcon className="size-3.5 fill-current text-amber-500" />}
            </h3>
            {project.description && <p className="text-sm text-muted-foreground">{project.description}</p>}
            {!!project.technologies?.length && (
              <p className="text-xs text-muted-foreground">{project.technologies.join(" · ")}</p>
            )}
            {(project.github_url || project.demo_url) && (
              <div className="mt-auto flex gap-3 pt-2 text-sm">
                {project.github_url && (
                  <a href={project.github_url} target="_blank" rel="noreferrer" className="hover:underline">
                    GitHub
                  </a>
                )}
                {project.demo_url && (
                  <a href={project.demo_url} target="_blank" rel="noreferrer" className="hover:underline">
                    Демо
                  </a>
                )}
              </div>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("flex gap-0.5", className)} role="img" aria-label={`Оценка ${rating} из 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <StarIcon
          key={i}
          className={cn("size-[1em]", i <= Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")}
        />
      ))}
    </span>
  );
}

// The first few are shown, the rest fold under a native <details>: no client JS on the page
const REVIEWS_SHOWN = 3;

function ReviewsBlock({
  reviews,
  stats,
  username,
  theme,
}: {
  reviews: PublicReview[];
  stats: ReviewStats;
  username: string;
  theme: Theme;
}) {
  const card = (review: PublicReview) => (
    <li key={review.id} className={cn("flex flex-col gap-2 p-4", theme.card)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="font-medium">{review.author_name}</span>
        <Stars rating={review.rating} className="text-sm" />
      </div>
      <p className="text-sm whitespace-pre-line">{review.text}</p>
      <time dateTime={review.created_at} className="text-xs text-muted-foreground">
        {reviewDate(review.created_at)}
      </time>
    </li>
  );
  const rest = reviews.slice(REVIEWS_SHOWN);
  return (
    <div className="flex flex-col gap-4">
      {stats.average !== null && (
        <div className="flex items-center gap-3">
          <span className="text-3xl font-semibold tabular-nums">{formatRating(stats.average)}</span>
          <span className="flex flex-col gap-0.5">
            <Stars rating={stats.average} className="text-base" />
            <span className="text-sm text-muted-foreground">{reviewsCount(stats.count)}</span>
          </span>
        </div>
      )}
      <ul className="flex flex-col gap-3">{reviews.slice(0, REVIEWS_SHOWN).map(card)}</ul>
      {rest.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer list-none text-sm font-medium text-muted-foreground hover:text-foreground group-open:hidden">
            Ещё {reviewsCount(rest.length)}
          </summary>
          <ul className="flex flex-col gap-3">{rest.map(card)}</ul>
        </details>
      )}
      <a
        href={`/@${username}/review`}
        className="flex items-center gap-1.5 self-start text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <PenLineIcon className="size-4" /> Оставить отзыв
      </a>
    </div>
  );
}

const count = new Intl.NumberFormat("ru-RU");

function GitHubBlock({ github, theme }: { github: PublicGitHub; theme: Theme }) {
  const stats = [
    { label: "репозиториев", value: github.public_repos },
    { label: "звёзд", value: github.total_stars },
    { label: "подписчиков", value: github.followers },
  ];
  const total = github.languages.reduce((sum, lang) => sum + lang.repos, 0) || 1;
  return (
    <div className={cn("flex flex-col gap-4 p-5", theme.card)}>
      <a
        href={github.html_url}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-2 font-medium hover:underline"
      >
        <LinkIcon icon="github" className="size-4" />
        {github.login}
        <ExternalLinkIcon className="size-3.5 text-muted-foreground" />
      </a>
      <dl className="grid grid-cols-3 gap-3">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="sr-only">{stat.label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{count.format(stat.value)}</dd>
            <dd className="text-xs text-muted-foreground">{stat.label}</dd>
          </div>
        ))}
      </dl>
      {github.languages.length > 0 && (
        <div className="flex flex-col gap-2">
          {/* Share of repositories per language */}
          <div className="flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            {github.languages.map((lang, i) => (
              <span
                key={lang.name}
                className="h-full bg-profile-accent"
                style={{ width: `${(lang.repos / total) * 100}%`, opacity: 1 - i * 0.14 }}
              />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {github.languages.map((lang) => (
              <li key={lang.name}>
                {lang.name} <span className="text-muted-foreground tabular-nums">{lang.repos}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
