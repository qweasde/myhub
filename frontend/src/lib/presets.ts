// Ready price lists for the sign-up survey, see src/data/service-presets.json.
import data from "@/data/service-presets.json";
import type { Sphere } from "@/lib/spheres";

export type PresetService = {
  title: string;
  duration?: number;
  /** A typical price, shown as a hint in the empty price field */
  price?: number;
  price_type?: "fixed" | "from" | "negotiable";
};

const SPECIALTIES = data.specialties as Record<string, PresetService[]>;
const SPHERE_PRESETS = data.spheres as Record<string, PresetService[]>;
// Longest key first: "мастер маникюра" must not stop at a shorter accidental match
const KEYS = Object.keys(SPECIALTIES).sort((a, b) => b.length - a.length);

/** The specialty's own list if a key word occurs in it, else the sphere's list. */
export function presetsFor(sphere: Sphere, specialty: string): PresetService[] {
  const text = specialty.toLowerCase().replace(/ё/g, "е");
  const key = KEYS.find((k) => text.includes(k));
  return (key && SPECIALTIES[key]) || SPHERE_PRESETS[sphere] || SPHERE_PRESETS.other;
}
