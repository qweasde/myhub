"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** "Создать профиль" on the 404 page: a free /@name is offered as the new page's address. */
export function ClaimAddressLink({ className, children }: { className?: string; children: React.ReactNode }) {
  // The browser's URL, not the internal /_profile-not-found the proxy rewrites to
  const name = usePathname().match(/^\/(?:@|u\/)([A-Za-z0-9_]{3,32})\/?$/)?.[1];
  return (
    <Link href={name ? `/start?username=${encodeURIComponent(name)}` : "/start"} className={className}>
      {children}
    </Link>
  );
}
