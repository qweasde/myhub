"use client";

import { useEffect, useRef } from "react";

// Momentum after release: velocity in px/ms, multiplied by this every frame (~60fps)
const FRICTION = 0.95;
const MIN_VELOCITY = 0.02;

/** A block to bring into view and flash; `nonce` changes on every request, so the same block can flash again */
export type PreviewFocus = { id: number; nonce: number } | null;

/**
 * The scrolling screen of a phone preview. The wheel, a touchpad and a finger scroll it
 * natively; with a mouse the screen is also dragged with the left button, like a finger on a
 * real phone, and keeps gliding after release.
 */
export function PhoneScroller({ focus, children }: { focus?: PreviewFocus; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; time: number; velocity: number } | null>(null);
  const glide = useRef(0);

  // The answer being edited: scroll its block into view and outline it for a moment
  useEffect(() => {
    const el = ref.current;
    if (!focus || !el || drag.current) return;
    const block = el.querySelector<HTMLElement>(`[data-preview-block="${focus.id}"]`);
    if (!block) return;
    cancelAnimationFrame(glide.current);
    // Rects are in screen pixels (the page is zoomed), and so is the scroller's scrollTop
    const top = block.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Leave room above the block for the Dynamic Island and the outline
    el.scrollTo({ top: Math.max(0, top - el.clientWidth * 0.2), behavior: reduceMotion ? "auto" : "smooth" });
    block.dataset.focused = "";
    const timer = setTimeout(() => delete block.dataset.focused, 1200);
    return () => {
      clearTimeout(timer);
      delete block.dataset.focused;
    };
  }, [focus]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return; // touch scrolls natively
    cancelAnimationFrame(glide.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, time: e.timeStamp, velocity: 0 };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const state = drag.current;
    const el = ref.current;
    if (!state || !el) return;
    const dy = state.y - e.clientY;
    const dt = Math.max(1, e.timeStamp - state.time);
    el.scrollTop += dy;
    // Smoothed, so the last jittery move doesn't decide the glide
    state.velocity = 0.8 * (dy / dt) + 0.2 * state.velocity;
    state.y = e.clientY;
    state.time = e.timeStamp;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const state = drag.current;
    const el = ref.current;
    drag.current = null;
    if (!state || !el) return;
    // Held still before releasing: no glide
    let velocity = e.timeStamp - state.time > 80 ? 0 : state.velocity;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = now - last;
      last = now;
      el.scrollTop += velocity * dt;
      velocity *= FRICTION ** (dt / 16);
      const atEdge = el.scrollTop <= 0 || el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
      if (Math.abs(velocity) > MIN_VELOCITY && !atEdge) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  };

  return (
    <div
      ref={ref}
      onWheel={() => cancelAnimationFrame(glide.current)}
      className="h-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {/* The inert page isn't hit-testable; this layer of the same height is what the pointer
          and the wheel land on */}
      <div className="relative">
        {children}
        <div
          aria-hidden
          className="absolute inset-0 cursor-grab select-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
      </div>
    </div>
  );
}
