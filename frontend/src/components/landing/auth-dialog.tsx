"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, Suspense, use, useState } from "react";
import { LoginForm } from "@/app/(auth)/login/login-form";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useMe } from "@/lib/session";
import { cn } from "@/lib/utils";

type Mode = "login" | "register";
type OpenAuth = (mode: Mode, username?: string) => void;

const AuthContext = createContext<OpenAuth | null>(null);

// The form keeps its own card look on /login; in the dialog the glass panel is the card,
// so the inner one goes transparent and the inputs get touch-sized.
const embeddedCard =
  "bg-transparent py-6 ring-0 [--card-spacing:--spacing(6)] [&_[data-slot=card-footer]]:border-0 [&_[data-slot=card-footer]]:bg-transparent [&_[data-slot=card-title]]:font-display [&_[data-slot=card-title]]:text-xl [&_[data-slot=card-title]]:font-medium [&_[data-slot=input]]:h-11 [&_[data-slot=input]]:rounded-xl [&_[data-slot=input]]:bg-white/70 [&_[data-slot=button]]:h-11 [&_[data-slot=button]]:rounded-full [&_[data-slot=button]]:bg-ink [&_[data-slot=button]]:text-white";

/** Sign-in dialog for the landing page; signing up goes to the survey. Children use useAuthDialog(). */
export function AuthDialogProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  const router = useRouter();
  // Signing up starts with the survey (/start): the page is assembled first, the account last
  const startSurvey = (username = "") => router.push(username ? `/start?username=${encodeURIComponent(username)}` : "/start");
  const openAuth: OpenAuth = (mode, username = "") => (mode === "register" ? startSurvey(username) : setOpen(true));

  return (
    <AuthContext value={openAuth}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="glass gap-0 rounded-[2rem] p-0 ring-0 [background:linear-gradient(180deg,rgb(255_255_255/0.9),rgb(255_255_255/0.74))] sm:max-w-md data-open:zoom-in-90 [&>[data-slot=dialog-close]]:top-4 [&>[data-slot=dialog-close]]:right-4 [&>[data-slot=dialog-close]]:size-9 [&>[data-slot=dialog-close]]:rounded-full"
        >
          <DialogTitle className="sr-only">Вход в MyHub</DialogTitle>
          <Suspense>
            <LoginForm className={embeddedCard} onSwitchMode={() => startSurvey()} />
          </Suspense>
        </DialogContent>
      </Dialog>
    </AuthContext>
  );
}

export function useAuthDialog() {
  const openAuth = use(AuthContext);
  if (!openAuth) throw new Error("useAuthDialog must be used inside AuthDialogProvider");
  return openAuth;
}

type ButtonProps = {
  mode: Mode;
  className?: string;
  children: React.ReactNode;
  /** Shown instead of children to someone who is already signed in */
  signedInLabel?: React.ReactNode;
};

/** Opens the dialog; for a signed-in visitor it is a link to the dashboard instead. */
export function AuthButton({ mode, className, children, signedInLabel = "Открыть кабинет" }: ButtonProps) {
  const openAuth = useAuthDialog();
  const { data: me } = useMe();
  if (me) {
    return (
      <Link href="/dashboard" className={className}>
        {signedInLabel}
      </Link>
    );
  }
  return (
    <button type="button" onClick={() => openAuth(mode)} className={cn(className)}>
      {children}
    </button>
  );
}
