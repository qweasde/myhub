import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/landing/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative flex flex-1 flex-col bg-paper">
      <header className="flex items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" aria-label="MyHub, на главную" className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-cobalt/50">
          <Logo />
        </Link>
        <Link
          href="/"
          className="flex h-10 items-center gap-1.5 rounded-full px-4 text-sm text-ink/70 transition-colors outline-none hover:bg-white/70 hover:text-ink focus-visible:ring-3 focus-visible:ring-cobalt/50"
        >
          <ArrowLeftIcon className="size-4" />
          На главную
        </Link>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-4 pt-4 pb-16">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
