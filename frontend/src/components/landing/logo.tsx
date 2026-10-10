import { cn } from "@/lib/utils";

/** Wordmark: "myhub" with the @ of a profile address as the mark */
export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span
        aria-hidden
        className={cn(
          "relative flex size-8 items-center justify-center rounded-[10px] font-display text-[15px] font-semibold",
          inverted ? "bg-white text-ink" : "bg-ink text-white",
        )}
      >
        @
        <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-lime ring-2 ring-paper" />
      </span>
      <span className={cn("font-display text-[17px] font-semibold tracking-tight", inverted ? "text-white" : "text-ink")}>
        myhub
      </span>
    </span>
  );
}
