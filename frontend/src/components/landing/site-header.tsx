"use client";

import { MenuIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuthDialog } from "@/components/landing/auth-dialog";
import { Logo } from "@/components/landing/logo";
import { NAV } from "@/components/landing/nav";
import { btn } from "@/components/landing/styles";
import { useMe } from "@/lib/session";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const openAuth = useAuthDialog();
  const { data: me } = useMe();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const actions = me ? (
    <Link href="/dashboard" className={btn.primarySm}>
      Кабинет
    </Link>
  ) : (
    <>
      <button type="button" onClick={() => openAuth("login")} className={btn.ghostSm}>
        Войти
      </button>
      <button type="button" onClick={() => openAuth("register")} className={cn(btn.primarySm, "max-sm:hidden")}>
        Попробовать
      </button>
    </>
  );

  return (
    <header className="fixed inset-x-0 top-0 z-40 px-4 pt-3 sm:pt-4">
      <div
        className={cn(
          "glass relative mx-auto flex h-14 max-w-5xl items-center gap-2 rounded-full pr-2 pl-5 transition-shadow duration-300",
          scrolled && "shadow-[inset_0_1px_0_rgb(255_255_255/0.95),0_20px_44px_-18px_rgb(14_16_21/0.35)]",
        )}
      >
        <Link href="/" aria-label="MyHub, на главную" className="mr-auto rounded-full outline-none focus-visible:ring-3 focus-visible:ring-cobalt/50">
          <Logo />
        </Link>

        <nav aria-label="Разделы" className="hidden items-center md:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-2 text-sm text-ink/70 transition-colors hover:bg-white/60 hover:text-ink focus-visible:ring-3 focus-visible:ring-cobalt/50 outline-none"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 md:ml-4">
          {actions}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
            className="flex size-10 items-center justify-center rounded-full text-ink hover:bg-white/60 md:hidden"
          >
            {menuOpen ? <XIcon className="size-5" /> : <MenuIcon className="size-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="mobile-menu"
          className="glass relative mx-auto mt-2 flex max-w-5xl flex-col gap-1 rounded-3xl p-2 md:hidden animate-in fade-in-0 slide-in-from-top-2 duration-200"
        >
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="rounded-2xl px-4 py-3 text-ink hover:bg-white/60"
            >
              {item.label}
            </a>
          ))}
          {!me && (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                openAuth("register");
              }}
              className={cn(btn.primary, "mt-1")}
            >
              Попробовать
            </button>
          )}
        </div>
      )}
    </header>
  );
}
