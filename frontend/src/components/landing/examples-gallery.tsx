"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EXAMPLES } from "@/components/landing/examples-data";
import { Phone } from "@/components/landing/phone";
import { THEMES } from "@/lib/themes";
import { cn } from "@/lib/utils";

/** Horizontal, snap-scrolling row of example pages with prev/next buttons. */
export function ExamplesGallery() {
  const track = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () =>
      setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  function scrollBy(direction: 1 | -1) {
    const el = track.current;
    const card = el?.querySelector("li");
    if (!el || !card) return;
    el.scrollBy({ left: direction * (card.clientWidth + 24), behavior: "smooth" });
  }

  return (
    <div className="relative">
      <ul
        ref={track}
        className="flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-px-4 px-4 pt-4 pb-10 [scrollbar-width:none] sm:scroll-px-[max(1rem,calc((100vw-72rem)/2))] sm:px-[max(1rem,calc((100vw-72rem)/2))] [&::-webkit-scrollbar]:hidden"
        aria-label="Примеры страниц"
      >
        {EXAMPLES.map((example) => {
          const p = example.profile;
          return (
            <li key={example.key} className="group flex w-[284px] shrink-0 snap-start flex-col gap-5">
              <Phone
                profile={p}
                scrollOnHover
                className="transition-transform duration-500 group-hover:-translate-y-1.5"
              />
              <div className="flex flex-col gap-1.5 px-1">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="size-3 rounded-full ring-1 ring-white/30"
                    style={{ background: `linear-gradient(135deg, ${THEMES[p.theme!].swatch[0]} 50%, ${THEMES[p.theme!].swatch[1]} 50%)` }}
                  />
                  <span className="text-xs tracking-wide text-white/55 uppercase">Тема «{THEMES[p.theme!].label}»</span>
                </div>
                <p className="font-medium text-white">
                  {p.display_name} <span className="text-white/50">· {example.role}</span>
                </p>
                <p className="text-sm text-white/60">{example.caption}</p>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mx-auto flex max-w-6xl justify-end gap-2 px-4">
        {([-1, 1] as const).map((dir) => (
          <button
            key={dir}
            type="button"
            onClick={() => scrollBy(dir)}
            disabled={dir === -1 ? edges.start : edges.end}
            aria-label={dir === -1 ? "Предыдущий пример" : "Следующий пример"}
            className={cn(
              "glass-dark relative flex size-12 items-center justify-center rounded-full text-white transition-opacity hover:bg-white/10 disabled:cursor-default disabled:opacity-35 focus-visible:ring-3 focus-visible:ring-lime/60 outline-none",
            )}
          >
            {dir === -1 ? <ChevronLeftIcon className="size-5" /> : <ChevronRightIcon className="size-5" />}
          </button>
        ))}
      </div>
    </div>
  );
}
