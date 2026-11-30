// The sign-up survey: a draft kept in the browser until the account exists, a live preview
// built from it, and the payload for POST /me/onboarding (backend/apps/profiles/onboarding.py).
import type { ProfileViewData } from "@/components/profile-view";
import type { AnyBlock, BlockType } from "@/lib/blocks";
import type { Action, Day, WorkFormat } from "@/lib/contacts";
import { presetsFor } from "@/lib/presets";
import type { Goal, Sphere } from "@/lib/spheres";
import { THEMES as THEME_STYLES, type ThemeName } from "@/lib/themes";

export type DraftService = {
  title: string;
  checked: boolean;
  /** As typed: digits only, "" when empty */
  price: string;
  priceType: "fixed" | "from" | "negotiable";
  duration?: number;
  /** Typical price from the preset, shown as a placeholder */
  hint?: number;
};

export type Draft = {
  goal: Goal | null;
  sphere: Sphere | null;
  profession: string;
  workFormats: WorkFormat[];
  address: string;
  visitArea: string;
  /** Seven days, Monday first; all null = not set */
  hours: Day[];
  channel: Exclude<Action, "email"> | null;
  contact: string;
  services: DraftService[];
  /** Specialty the services list was built for: a new specialty rebuilds it */
  servicesFor: string;
  displayName: string;
  location: string;
  bio: string;
  username: string;
  /** Picked on the first step; null = the one that suits the sphere */
  theme: ThemeName | null;
};

export const EMPTY_DRAFT: Draft = {
  goal: null,
  sphere: null,
  profession: "",
  workFormats: [],
  address: "",
  visitArea: "",
  hours: Array(7).fill(null),
  channel: null,
  contact: "",
  services: [],
  servicesFor: "",
  displayName: "",
  location: "",
  bio: "",
  username: "",
  theme: null,
};

const STORAGE_KEY = "myhub:onboarding";

export function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_DRAFT;
    const draft: Draft = { ...EMPTY_DRAFT, ...JSON.parse(raw) };
    // A theme that no longer exists falls back to the sphere's one
    return draft.theme && !(draft.theme in THEME_STYLES) ? { ...draft, theme: null } : draft;
  } catch {
    return EMPTY_DRAFT;
  }
}

export function saveDraft(draft: Draft) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Private mode or full storage: the survey still works, it just won't survive a reload
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

export function servicesFromPresets(sphere: Sphere, profession: string): DraftService[] {
  return presetsFor(sphere, profession).map((p, i) => ({
    title: p.title,
    // The first few are pre-selected: most people keep them, unticking is quicker than ticking
    checked: i < 3,
    price: "",
    priceType: p.price_type ?? "fixed",
    duration: p.duration,
    hint: p.price,
  }));
}

// --- Same choices as the backend (onboarding.py) -------------------------------------

const THEMES: Record<Sphere, ThemeName> = {
  medicine: "minimal",
  beauty: "portfolio",
  law: "minimal",
  education: "portfolio",
  psychology: "portfolio",
  sport: "dark",
  home: "minimal",
  creative: "creative",
  it: "developer",
  other: "minimal",
};
const PORTFOLIO_SPHERES: Sphere[] = ["creative", "it", "home", "beauty"];

export function layoutFor(sphere: Sphere, goal: Goal): BlockType[] {
  if (goal === "job") {
    return ["profile", "links", "experience", "education", "skills", "projects", ...(sphere === "it" ? (["github"] as const) : []), "languages", "contact"];
  }
  return ["profile", "services", ...(PORTFOLIO_SPHERES.includes(sphere) ? (["projects"] as const) : []), "reviews", "location", "contact", "links"];
}

// --- Draft -> profile ------------------------------------------------------------------

/** Contact fields for the chosen main channel. WhatsApp numbers take calls too. */
function contactFields(d: Draft) {
  const value = d.contact.trim();
  if (!d.channel || !value) return {};
  switch (d.channel) {
    case "whatsapp":
      return { whatsapp: value, phone: value, primary_action: "whatsapp" as const };
    case "phone":
      return { phone: value, primary_action: "phone" as const };
    case "telegram":
      return { telegram: value.replace(/^@/, ""), primary_action: "telegram" as const };
    case "booking":
      return { booking_url: value, primary_action: "booking" as const };
  }
}

function chosenServices(d: Draft) {
  return d.services
    .filter((s) => s.checked && s.title.trim() && (s.priceType === "negotiable" || s.price !== ""))
    .map((s) => ({
      title: s.title.trim(),
      price: s.priceType === "negotiable" ? null : Number(s.price),
      price_type: s.priceType,
      duration: s.duration ?? null,
    }));
}

export function toPayload(d: Draft) {
  const clients = d.goal !== "job";
  return {
    profile: {
      sphere: d.sphere ?? "other",
      goal: d.goal ?? "clients",
      profession: d.profession.trim(),
      display_name: d.displayName.trim(),
      location: d.location.trim(),
      bio: d.bio.trim(),
      ...(clients
        ? {
            work_formats: d.workFormats,
            address: d.workFormats.includes("office") ? d.address.trim() : "",
            visit_area: d.workFormats.includes("visit") ? d.visitArea.trim() : "",
            hours: d.hours.some(Boolean) ? d.hours : [],
          }
        : {}),
      ...contactFields(d),
      ...(d.theme ? { theme: d.theme } : {}),
    },
    services: clients ? chosenServices(d) : [],
  };
}

/** What the page looks like from the answers so far (unfilled blocks show as placeholders). */
export function toPreview(d: Draft, username: string): ProfileViewData {
  const sphere = d.sphere ?? "other";
  const goal = d.goal ?? "clients";
  const { profile } = toPayload(d);
  const contact = contactFields(d);
  return {
    username: username || "ваше_имя",
    display_name: profile.display_name,
    profession: profile.profession,
    bio: profile.bio,
    location: profile.location,
    avatar: null,
    theme: d.theme ?? THEMES[sphere],
    status: "",
    work_formats: profile.work_formats ?? [],
    address: profile.address ?? "",
    visit_area: profile.visit_area ?? "",
    hours: profile.hours ?? [],
    ...contact,
    primary_action: contact.primary_action ?? "",
    blocks: layoutFor(sphere, goal).map((type, i) => ({ id: i + 1, type, config: {} }) as AnyBlock),
    // Ticked services appear right away; one without a price yet shows "цена —"
    services: d.services
      .filter((s) => s.checked && s.title.trim())
      .map((s, i) => ({
        id: i + 1,
        order: i + 1,
        title: s.title.trim(),
        price: s.priceType === "negotiable" || s.price === "" ? null : Number(s.price),
        price_type: s.priceType,
        duration: s.duration ?? null,
      })),
    links: [],
    projects: [],
    skills: [],
    experience: [],
    education: [],
    languages: [],
    github: null,
    reviews: [],
    review_stats: { count: 0, average: null },
  } as ProfileViewData;
}

/** Rough share of the page that is filled in, for the "Основа готова на N%" line */
export function completeness(d: Draft): number {
  const checks = [
    !!d.profession.trim(),
    !!d.displayName.trim(),
    !!d.location.trim(),
    !!d.bio.trim(),
    !!(d.channel && d.contact.trim()),
    d.goal === "job" || chosenServices(d).length > 0,
    d.goal === "job" || d.workFormats.length > 0,
    false, // photo: after sign-up
    false, // works / diplomas: after sign-up
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
