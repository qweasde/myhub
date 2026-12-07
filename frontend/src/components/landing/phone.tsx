import { PhoneScroller, type PreviewFocus } from "@/components/landing/phone-scroller";
import { ProfileView, type ProfileViewData } from "@/components/profile-view";
import { cn } from "@/lib/utils";

// The page is laid out at a real phone width and zoomed down to fit the frame
const PAGE_WIDTH = 360;

type Props = {
  profile: ProfileViewData;
  /** Screen width in CSS pixels */
  width?: number;
  /** Screen height in CSS pixels */
  height?: number;
  /** Scroll the page inside the frame while the parent `.group` is hovered */
  scrollOnHover?: boolean;
  /** The screen scrolls like a real phone (wheel, touchpad, finger); the Dynamic Island stays */
  scrollable?: boolean;
  /** With `scrollable`: scroll this block into view and flash it */
  focus?: PreviewFocus;
  /** Show dashed placeholders for empty blocks, with these texts */
  hints?: Partial<Record<ProfileViewData["blocks"][number]["type"], string>>;
  className?: string;
};

/** A public page inside a phone frame. Decorative: links inside are inert. */
export function Phone({ profile, width = 264, height = 540, scrollOnHover, scrollable, focus, hints, className }: Props) {
  const zoom = width / PAGE_WIDTH;
  // Bezel, corners and the Dynamic Island scale with the screen, so small previews keep
  // the proportions of a real phone (tuned at width 264: 10px bezel, 32px corners, 80x20 island)
  const bezel = Math.max(4, Math.round(width * 0.038));
  const radius = Math.round(width * 0.12);
  const page = (
    <div
      inert
      aria-hidden
      className={cn(
        // A short page still fills the whole screen with its theme background
        "phone-page flex flex-col",
        scrollOnHover && "group-hover:[translate:0_var(--phone-scroll)] group-focus-within:[translate:0_var(--phone-scroll)]",
      )}
      style={
        {
          width: PAGE_WIDTH,
          zoom,
          minHeight: Math.ceil(height / zoom),
          "--phone-scroll": `min(0px, calc(-100% + ${Math.round(height / zoom)}px))`,
        } as React.CSSProperties
      }
    >
      <ProfileView profile={profile} preview={!!hints} hints={hints} className="flex-1" />
    </div>
  );
  return (
    <div
      className={cn(
        "relative w-fit shrink-0 bg-[#0e1015] shadow-[0_40px_80px_-30px_rgb(14_16_21/0.55),0_0_0_1px_rgb(255_255_255/0.08)_inset]",
        className,
      )}
      style={{ padding: bezel, borderRadius: radius + bezel }}
    >
      <div className="relative overflow-hidden bg-white" style={{ width, height, borderRadius: radius }}>
        {scrollable ? <PhoneScroller focus={focus}>{page}</PhoneScroller> : <div className="h-full">{page}</div>}
        {/* Dynamic Island; the faint rim keeps it visible over dark themes */}
        <div
          className="absolute left-1/2 -translate-x-1/2 rounded-full bg-[#0e1015] ring-1 ring-white/15"
          style={{ top: width * 0.038, width: width * 0.3, height: width * 0.076 }}
        />
      </div>
    </div>
  );
}
