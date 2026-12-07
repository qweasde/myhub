"use client";

import {
  ChartLineIcon,
  ExternalLinkIcon,
  FileTextIcon,
  FolderKanbanIcon,
  FileInputIcon,
  HouseIcon,
  LayoutDashboardIcon,
  LayoutTemplateIcon,
  PhoneIcon,
  ReceiptTextIcon,
  LinkIcon,
  type LucideIcon,
  MessageSquareQuoteIcon,
  SparklesIcon,
  UserIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { LivePreviewButton, LivePreviewPanel } from "@/components/live-preview";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { auth } from "@/lib/auth";
import { useCollection } from "@/lib/queries";
import { useMe, useRefreshMe } from "@/lib/session";
import type { Copy, Section } from "@/lib/spheres";
import { useSphere } from "@/lib/use-sphere";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string | ((copy: Copy) => string);
  icon: LucideIcon;
  /** Shown only when one of these sections is on for the user (sphere, goal, overrides) */
  sections?: Section[];
};

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Обзор", icon: LayoutDashboardIcon },
  { href: "/dashboard/builder", label: "Конструктор", icon: LayoutTemplateIcon },
  { href: "/dashboard/profile", label: "Профиль", icon: UserIcon },
  { href: "/dashboard/services", label: "Услуги", icon: ReceiptTextIcon, sections: ["services"] },
  { href: "/dashboard/contacts", label: "Контакты", icon: PhoneIcon, sections: ["contacts"] },
  { href: "/dashboard/reviews", label: "Отзывы", icon: MessageSquareQuoteIcon },
  { href: "/dashboard/projects", label: (c) => c.projectsTitle, icon: FolderKanbanIcon, sections: ["projects"] },
  { href: "/dashboard/skills", label: (c) => c.skillsTitle, icon: SparklesIcon, sections: ["skills"] },
  { href: "/dashboard/resume", label: (c) => c.resumeTitle, icon: FileTextIcon, sections: ["resume"] },
  { href: "/dashboard/links", label: "Ссылки", icon: LinkIcon },
  { href: "/dashboard/import", label: "Импорт", icon: FileInputIcon, sections: ["import", "github"] },
  { href: "/dashboard/analytics", label: "Аналитика", icon: ChartLineIcon },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: me, isError } = useMe();
  const refreshMe = useRefreshMe();
  const { copy, sections, loaded } = useSphere();
  // Until the profile loads, only the sections everyone has (no flash of foreign ones)
  // New reviews wait for approval: a counter next to the section
  const pendingReviews = useCollection("reviews").list.data?.filter((r) => !r.is_approved).length;
  const nav = NAV.filter((item) => !item.sections || (loaded && item.sections.some((s) => sections.has(s))));

  useEffect(() => {
    if (me === null) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [me, pathname, router]);

  async function logout() {
    await auth.logout();
    await refreshMe();
    toast.success("Вы вышли из аккаунта");
    router.replace("/login");
  }

  if (isError) {
    return <p className="m-auto text-muted-foreground">Сервер недоступен. Обновите страницу позже.</p>;
  }
  // The shell and the page render right away (instant navigation); only the header waits for /me.
  // A missing session is caught by proxy.ts, an expired one by the redirect above.

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b">
        <div
          className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between px-4 sm:px-6"
        >
          <Link href="/dashboard" className="font-semibold tracking-tight">
            MyHub
          </Link>
          {me ? (
            <div className="flex items-center gap-3 text-sm">
              <Link
                href="/"
                className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                <HouseIcon className="size-3.5" aria-hidden />
                <span className="max-sm:sr-only">На сайт</span>
              </Link>
              <Link
                href={`/@${me.username}`}
                target="_blank"
                className="flex items-center gap-1 font-mono text-muted-foreground hover:text-foreground"
              >
                @{me.username}
                <ExternalLinkIcon className="size-3.5" />
              </Link>
              <Button variant="outline" size="sm" onClick={logout}>
                Выйти
              </Button>
            </div>
          ) : (
            <Skeleton className="h-8 w-40" />
          )}
        </div>
      </header>
      <div
        // The live preview stays on every page, so switching sections never shifts the layout
        className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-4 py-6 sm:px-6 md:flex-row md:gap-10 md:py-10"
      >
        <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:w-48 md:shrink-0 md:flex-col md:px-0">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
                pathname === href && "bg-muted font-medium text-foreground",
              )}
            >
              <Icon className="size-4" />
              {typeof label === "function" ? label(copy) : label}
              {href === "/dashboard/reviews" && !!pendingReviews && (
                <span className="ml-auto rounded-full bg-amber-500 px-1.5 text-xs font-medium text-white tabular-nums" aria-label="новых">
                  {pendingReviews}
                </span>
              )}
            </Link>
          ))}
        </nav>
        {/* @container: page grids follow the space left next to the preview, not the viewport */}
        <main className="@container min-w-0 flex-1">{children}</main>
        <LivePreviewPanel />
        <LivePreviewButton />
      </div>
    </div>
  );
}
