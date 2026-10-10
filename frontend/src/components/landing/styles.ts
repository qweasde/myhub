// Shared button looks for the landing page

const base =
  "relative inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[transform,box-shadow,background-color] duration-200 outline-none select-none focus-visible:ring-3 focus-visible:ring-cobalt/50 active:scale-[0.97] [&_svg]:size-4 [&_svg]:shrink-0";

export const btn = {
  /** Ink pill: the one main action on a screen */
  primary: `${base} h-12 px-6 bg-ink text-white shadow-[0_10px_30px_-10px_rgb(14_16_21/0.6),inset_0_1px_0_rgb(255_255_255/0.18)] hover:shadow-[0_14px_36px_-10px_rgb(255_90_44/0.55),inset_0_1px_0_rgb(255_255_255/0.18)]`,
  /** Glass pill for secondary actions */
  glass: `${base} glass h-12 px-6 text-ink hover:bg-white/70`,
  /** Compact versions for the header */
  primarySm: `${base} h-10 px-4 text-sm bg-ink text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] hover:bg-ink/85`,
  ghostSm: `${base} h-10 px-4 text-sm text-ink hover:bg-white/60`,
};
