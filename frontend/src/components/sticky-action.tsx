"use client";

import { useEffect, useState } from "react";
import type { ContactButton } from "@/lib/contacts";
import { PrimaryButton } from "@/components/profile-blocks";
import { cn } from "@/lib/utils";

/**
 * Phone screens: the main action stays reachable at the bottom while scrolling, but only
 * while no other copy of it ([data-main-cta]: header, "Связаться" block) is on screen.
 */
export function StickyAction({ button }: { button: ContactButton }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const targets = document.querySelectorAll("[data-main-cta]");
    const onScreen = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
      }
      setVisible(onScreen.size === 0);
    });
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  return (
    <div
      aria-hidden={!visible}
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 bg-linear-to-t from-background via-background/90 to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] transition-[translate,opacity] duration-300 sm:hidden",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0",
      )}
    >
      <PrimaryButton button={button} className="w-full" tabIndex={visible ? undefined : -1} />
    </div>
  );
}
