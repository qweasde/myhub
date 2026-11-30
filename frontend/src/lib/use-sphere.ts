"use client";

import { useMemo } from "react";
import { useProfile } from "@/lib/queries";
import { type Copy, copyFor, type Section, type SectionOverrides, type Sphere, visibleSections } from "@/lib/spheres";

/** Texts and visible sections for the signed-in user. Neutral defaults until the profile loads. */
export function useSphere(): { sphere: Sphere; copy: Copy; sections: Set<Section>; loaded: boolean } {
  const { data: profile } = useProfile();
  return useMemo(() => {
    const sphere = profile?.sphere ?? "other";
    const goal = profile?.goal ?? "clients";
    return {
      sphere,
      copy: copyFor(sphere, goal),
      sections: visibleSections(sphere, goal, profile?.section_overrides as SectionOverrides | undefined),
      loaded: !!profile,
    };
  }, [profile]);
}
