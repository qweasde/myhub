"use client";

import { EyeIcon } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { ProfileView, type ProfileViewData } from "@/components/profile-view";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { AnyBlock } from "@/lib/blocks";
import { clearPreviewFocus, usePreviewFocus } from "@/lib/preview-focus";
import { useCollection, useGitHub, useProfile } from "@/lib/queries";
import { reviewStats } from "@/lib/reviews";

/** What /@username shows, assembled from the dashboard's own (already cached) queries. */
function usePreviewData(): ProfileViewData | undefined {
  const { data: profile } = useProfile();
  const blocks = useCollection("blocks").list.data;
  const links = useCollection("links").list.data;
  const projects = useCollection("projects").list.data;
  const skills = useCollection("skills").list.data;
  const experience = useCollection("experience").list.data;
  const education = useCollection("education").list.data;
  const languages = useCollection("languages").list.data;
  const services = useCollection("services").list.data;
  const reviews = useCollection("reviews").list.data;
  const github = useGitHub().status.data;

  return useMemo(() => {
    if (
      !profile || !blocks || !links || !projects || !skills || !experience || !education || !languages || !services ||
      !reviews || !github
    ) {
      return undefined;
    }
    // Only approved reviews are on the page
    const approved = reviews.filter((r) => r.is_approved);
    return {
      ...profile,
      blocks: blocks.filter((b) => b.is_visible ?? true) as unknown as AnyBlock[],
      links: links.filter((l) => l.is_visible ?? true).map(({ id, title, url, icon }) => ({ id, title, url, icon })),
      projects,
      skills: skills.map((s) => s.name),
      experience,
      education,
      languages,
      services,
      reviews: approved,
      review_stats: reviewStats(approved),
      github: github.account?.synced_at ? github.account : null,
    };
  }, [profile, blocks, links, projects, skills, experience, education, languages, services, reviews, github]);
}

function PreviewBody() {
  const preview = usePreviewData();
  return preview ? <ProfileView profile={preview} preview /> : <Skeleton className="m-6 h-96" />;
}

/** Right-hand column on wide screens: the public page as it looks after the last save. */
export function LivePreviewPanel() {
  const scroller = useRef<HTMLDivElement>(null);
  const focus = usePreviewFocus();

  // Builder asked for a block: scroll it into view inside the panel and flash it
  useEffect(() => {
    const container = scroller.current;
    if (!focus || !container || container.offsetParent === null) return; // panel hidden on narrow screens
    const target = container.querySelector<HTMLElement>(`[data-preview-block="${focus.id}"]`);
    if (!target) {
      toast.info("Блок скрыт, поэтому его нет на странице");
      return;
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
    container.scrollTo({ top: Math.max(0, top - 24), behavior: reduceMotion ? "auto" : "smooth" });
    target.dataset.focused = "";
    // The selection is momentary: it ends on its own, or as soon as the user scrolls the
    // preview themselves (wheel, touch, keys). The smooth scroll above fires none of these.
    const timer = setTimeout(clearPreviewFocus, 1600);
    const userScroll = ["wheel", "touchmove", "keydown", "pointerdown"] as const;
    userScroll.forEach((type) => container.addEventListener(type, clearPreviewFocus, { passive: true }));
    return () => {
      clearTimeout(timer);
      userScroll.forEach((type) => container.removeEventListener(type, clearPreviewFocus));
      delete target.dataset.focused;
    };
  }, [focus]);

  return (
    <aside className="hidden w-[400px] shrink-0 xl:block 2xl:w-[460px]" aria-label="Превью страницы">
      <div className="sticky top-6">
        <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Превью</p>
        <div ref={scroller} className="max-h-[calc(100vh-7rem)] overflow-y-auto rounded-xl border shadow-sm">
          <PreviewBody />
        </div>
      </div>
    </aside>
  );
}

/** Narrow screens: no room for a column, so the preview opens in a dialog. */
export function LivePreviewButton() {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button className="fixed right-4 bottom-4 z-40 rounded-full shadow-lg xl:hidden" />}
      >
        <EyeIcon /> Превью
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto p-0 sm:max-w-lg">
        <DialogTitle className="sr-only">Превью страницы</DialogTitle>
        <PreviewBody />
      </DialogContent>
    </Dialog>
  );
}
