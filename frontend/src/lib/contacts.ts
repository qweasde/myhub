// Contact buttons, prices and opening hours: shared by the public page, the preview and the
// dashboard forms. Mirrors the Profile/Service fields in backend/apps/profiles/models.py.
import type { components } from "@/lib/api-schema";

type Schemas = components["schemas"];
export type Action = Schemas["PrimaryActionEnum"];
export type WorkFormat = Schemas["WorkFormatsEnum"];
export type Service = Schemas["Service"];
/** One day of the week: null is a day off. The API returns 7 of them, Monday first. */
export type Day = { from: string; to: string } | null;

type ContactFields = {
  phone?: string;
  whatsapp?: string;
  telegram?: string;
  booking_url?: string;
  contact_email?: string;
  primary_action?: Action | "";
};

export const ACTIONS: Record<Action, { label: string; button: string }> = {
  whatsapp: { label: "WhatsApp", button: "Написать в WhatsApp" },
  telegram: { label: "Telegram", button: "Написать в Telegram" },
  phone: { label: "Звонок", button: "Позвонить" },
  booking: { label: "Онлайн-запись", button: "Записаться онлайн" },
  email: { label: "Email", button: "Написать на почту" },
};

// Order of the buttons when the user hasn't picked a main one
const ORDER: Action[] = ["booking", "whatsapp", "telegram", "phone", "email"];

function href(action: Action, c: ContactFields): string | null {
  switch (action) {
    case "whatsapp":
      return c.whatsapp ? `https://wa.me/${c.whatsapp.replace(/\D/g, "")}` : null;
    case "telegram":
      return c.telegram ? `https://t.me/${c.telegram}` : null;
    case "phone":
      return c.phone ? `tel:${c.phone}` : null;
    case "booking":
      return c.booking_url || null;
    case "email":
      return c.contact_email ? `mailto:${c.contact_email}` : null;
  }
}

export type ContactButton = { action: Action; href: string; label: string; button: string };

/** Every filled channel, the main one first. */
export function contactButtons(c: ContactFields): ContactButton[] {
  const order = c.primary_action ? [c.primary_action, ...ORDER.filter((a) => a !== c.primary_action)] : ORDER;
  return order.flatMap((action) => {
    const url = href(action, c);
    return url ? [{ action, href: url, ...ACTIONS[action] }] : [];
  });
}

/** "+79991234567" -> "+7 999 123-45-67" (other countries stay as they are) */
export function formatPhone(phone: string): string {
  const m = phone.match(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+7 ${m[1]} ${m[2]}-${m[3]}-${m[4]}` : phone;
}

const rub = new Intl.NumberFormat("ru-RU");

export function formatPrice(s: Pick<Service, "price" | "price_type">): string {
  if (s.price_type === "negotiable") return "по договорённости";
  // Only the sign-up preview has priced services without a price yet
  if (s.price == null) return "цена —";
  if (s.price === 0) return "бесплатно";
  return `${s.price_type === "from" ? "от " : ""}${rub.format(s.price)} ₽`;
}

export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} ч`, m && `${m} мин`].filter(Boolean).join(" ");
}

export const WORK_FORMATS: Record<WorkFormat, string> = {
  office: "Приём в кабинете",
  visit: "Выезд к клиенту",
  online: "Онлайн",
};

const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

/** Groups equal neighbouring days: "Пн–Пт 10:00–20:00", "Сб 11:00–16:00", "Вс выходной". */
export function formatHours(hours: Day[] | undefined): string[] {
  if (!hours || hours.length !== 7 || hours.every((d) => d === null)) return [];
  const label = (d: Day) => (d ? `${d.from}–${d.to}` : "выходной");
  const rows: string[] = [];
  let start = 0;
  for (let i = 1; i <= 7; i++) {
    if (i === 7 || label(hours[i]) !== label(hours[start])) {
      const days = i - 1 === start ? DAYS[start] : `${DAYS[start]}–${DAYS[i - 1]}`;
      rows.push(`${days} ${label(hours[start])}`);
      start = i;
    }
  }
  return rows;
}

/** Yandex Maps search for the address: works without an API key or coordinates. */
export function mapUrl(address: string): string {
  return `https://yandex.ru/maps/?text=${encodeURIComponent(address)}`;
}

/** Price list grouped by category, in the user's order; services without one come first. */
export function groupServices<T extends Pick<Service, "category">>(services: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const s of services) {
    const key = s.category?.trim() ?? "";
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.entries()].sort(([a], [b]) => (a === "" ? -1 : b === "" ? 1 : 0));
}
