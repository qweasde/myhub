// Blocks of a specialist's business card: price list, address and hours, contact buttons.
// Server-safe (no hooks): rendered on /@username and in the dashboard preview.
import { CalendarCheckIcon, ClockIcon, MailIcon, MapPinIcon, NavigationIcon, PhoneIcon } from "lucide-react";
import { siTelegram, siWhatsapp } from "simple-icons";
import type { ProfileViewData } from "@/components/profile-view";
import {
  type Action,
  type ContactButton,
  type Day,
  WORK_FORMATS,
  formatDuration,
  formatHours,
  formatPhone,
  formatPrice,
  groupServices,
  mapUrl,
} from "@/lib/contacts";
import type { THEMES } from "@/lib/themes";
import { cn } from "@/lib/utils";

type Theme = (typeof THEMES)[keyof typeof THEMES];

export function ActionIcon({ action, className }: { action: Action; className?: string }) {
  const brand = action === "whatsapp" ? siWhatsapp : action === "telegram" ? siTelegram : null;
  if (brand) {
    return (
      <svg aria-hidden viewBox="0 0 24 24" className={cn("size-4 shrink-0 fill-current", className)}>
        <path d={brand.path} />
      </svg>
    );
  }
  const Icon = action === "phone" ? PhoneIcon : action === "booking" ? CalendarCheckIcon : MailIcon;
  return <Icon aria-hidden className={cn("size-4 shrink-0", className)} />;
}

/** The main action of the page as a large accent button */
export function PrimaryButton({
  button,
  className,
  main,
  tabIndex,
}: {
  button: ContactButton;
  className?: string;
  /** A copy the sticky phone button watches: while it is on screen, the sticky one hides */
  main?: boolean;
  tabIndex?: number;
}) {
  const external = button.href.startsWith("http");
  return (
    <a
      href={button.href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      data-track-action={button.action}
      data-main-cta={main ? "" : undefined}
      tabIndex={tabIndex}
      className={cn(
        "flex items-center justify-center gap-2 rounded-full bg-profile-accent px-6 py-3 font-medium text-profile-accent-foreground shadow-sm transition-transform active:scale-[0.98]",
        className,
      )}
    >
      <ActionIcon action={button.action} />
      {button.button}
    </a>
  );
}

export function ServicesBlock({ services, theme }: { services: ProfileViewData["services"]; theme: Theme }) {
  return (
    <div className="flex flex-col gap-6">
      {groupServices(services).map(([category, items]) => (
        <div key={category || "_"} className="flex flex-col gap-2">
          {category && <h3 className="text-sm font-medium text-muted-foreground">{category}</h3>}
          <ul className={cn("flex flex-col divide-y divide-border", theme.card)}>
            {items.map((s) => (
              <li key={s.id} className="flex items-start justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{s.title}</p>
                  {(s.description || s.duration) && (
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {[formatDuration(s.duration), s.description].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>
                <p className="shrink-0 text-right font-semibold whitespace-nowrap tabular-nums">{formatPrice(s)}</p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function hasLocation(p: ProfileViewData) {
  return Boolean(p.address || p.visit_area || p.work_formats?.length || formatHours(p.hours as Day[]).length);
}

export function LocationBlock({ profile, theme }: { profile: ProfileViewData; theme: Theme }) {
  const hours = formatHours(profile.hours as Day[]);
  return (
    <div className={cn("flex flex-col gap-4 p-5", theme.card)}>
      {!!profile.work_formats?.length && (
        <div className="flex flex-wrap gap-2">
          {profile.work_formats.map((f) => (
            <span key={f} className={cn("px-3 py-1 text-sm", theme.chip)}>
              {WORK_FORMATS[f]}
            </span>
          ))}
        </div>
      )}
      {profile.address && (
        <div className="flex items-start gap-3">
          <MapPinIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="flex flex-col gap-0.5">
            <span>{profile.address}</span>
            {profile.address_note && <span className="text-sm text-muted-foreground">{profile.address_note}</span>}
            <a
              href={mapUrl(profile.address)}
              target="_blank"
              rel="noreferrer"
              className="mt-1 text-sm font-medium text-profile-accent hover:underline"
            >
              Открыть на карте
            </a>
          </div>
        </div>
      )}
      {profile.visit_area && (
        <div className="flex items-start gap-3">
          <NavigationIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span>
            <span className="text-muted-foreground">Выезд: </span>
            {profile.visit_area}
          </span>
        </div>
      )}
      {hours.length > 0 && (
        <div className="flex items-start gap-3">
          <ClockIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <ul className="flex flex-col gap-0.5">
            {hours.map((row) => (
              <li key={row}>{row}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ContactButtonsBlock({
  title,
  text,
  buttons,
  phone,
  theme,
}: {
  title: string;
  text: string;
  buttons: ContactButton[];
  phone?: string;
  theme: Theme;
}) {
  const [main, ...rest] = buttons;
  return (
    <section className={cn("flex flex-col items-center gap-4 px-6 py-8 text-center", theme.contact)}>
      <h2 className="text-lg font-semibold">{title}</h2>
      {text && <p className="max-w-prose text-muted-foreground">{text}</p>}
      <PrimaryButton button={main} main className="w-full max-w-xs" />
      {rest.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2">
          {rest.map((b) => {
            const external = b.href.startsWith("http");
            return (
              <a
                key={b.action}
                href={b.href}
                target={external ? "_blank" : undefined}
                rel={external ? "noreferrer" : undefined}
                data-track-action={b.action}
                className={cn("flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all", theme.link)}
              >
                <ActionIcon action={b.action} />
                {b.label}
              </a>
            );
          })}
        </div>
      )}
      {phone && <span className="text-sm text-muted-foreground tabular-nums">{formatPhone(phone)}</span>}
    </section>
  );
}
