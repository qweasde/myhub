"use client";

import { ArrowRightIcon, ExternalLinkIcon } from "lucide-react";
import Link from "next/link";
import { btn } from "@/components/landing/styles";
import { useMe } from "@/lib/session";
import { cn } from "@/lib/utils";

/**
 * Different content for guests and signed-in visitors. The guest version renders first
 * (it is what the static HTML contains) and swaps once /me answers.
 */
export function ForViewer({ guest, member }: { guest: React.ReactNode; member: React.ReactNode }) {
  const { data: me } = useMe();
  return me ? member : guest;
}

/** "Open dashboard" + "My page" for a signed-in visitor */
export function MemberActions({ className, dark }: { className?: string; dark?: boolean }) {
  const { data: me } = useMe();
  if (!me) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      <Link href="/dashboard" className={cn(btn.primary, dark && "bg-white text-ink")}>
        Открыть кабинет <ArrowRightIcon />
      </Link>
      <Link
        href={`/@${me.username}`}
        target="_blank"
        className={cn(btn.glass, dark && "glass-dark text-white hover:bg-white/10")}
      >
        <span className="font-mono text-sm">myhub.site/@{me.username}</span>
        <ExternalLinkIcon />
      </Link>
    </div>
  );
}
