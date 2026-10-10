"use client";

import Link from "next/link";
import { createContext, Suspense, use, useState } from "react";
import { LoginForm } from "@/app/(auth)/login/login-form";
import { RegisterForm } from "@/app/(auth)/register/register-form";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useMe } from "@/lib/session";
import { cn } from "@/lib/utils";

type Mode = "login" | "register";
type OpenAuth = (mode: Mode, username?: string) => void;

const AuthContext = createContext<OpenAuth | null>(null);

// The forms keep their own card look on /login and /register; in the dialog the glass
// panel is the card, so the inner one goes transparent and the inputs get touch-sized.
const embeddedCard =
  "bg-transparent py-6 ring-0 [--card-spacing:--spacing(6)] [&_[data-slot=card-footer]]:border-0 [&_[data-slot=card-footer]]:bg-transparent [&_[data-slot=card-title]]:font-display [&_[data-slot=card-title]]:text-xl [&_[data-slot=card-title]]:font-medium [&_[data-slot=input]]:h-11 [&_[data-slot=input]]:rounded-xl [&_[data-slot=input]]:bg-white/70 [&_[data-slot=button]]:h-11 [&_[data-slot=button]]:rounded-full [&_[data-slot=button]]:bg-ink [&_[data-slot=button]]:text-white";

/** Sign-in / sign-up dialog for the landing page. Children open it with useAuthDialog(). */
export function AuthDialogProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ open: boolean; mode: Mode; username: string }>({
    open: false,
    mode: "register",
    username: "",
  });

  const openAuth: OpenAuth = (mode, username = "") => setState({ open: true, mode, username });
  const switchTo = (mode: Mode) => setState((s) => ({ ...s, mode }));

  return (
    <AuthContext value={openAuth}>
      {children}
      <Dialog open={state.open} onOpenChange={(open) => setState((s) => ({ ...s, open }))}>
        <DialogContent
          className="glass gap-0 rounded-[2rem] p-0 ring-0 [background:linear-gradient(180deg,rgb(255_255_255/0.9),rgb(255_255_255/0.74))] sm:max-w-md data-open:zoom-in-90 [&>[data-slot=dialog-close]]:top-4 [&>[data-slot=dialog-close]]:right-4 [&>[data-slot=dialog-close]]:size-9 [&>[data-slot=dialog-close]]:rounded-full"
        >
          <DialogTitle className="sr-only">{state.mode === "login" ? "Вход в MyHub" : "Регистрация в MyHub"}</DialogTitle>
          {/* key: remount on mode switch so each form starts clean */}
          <Suspense>
            {state.mode === "login" ? (
              <LoginForm key="login" className={embeddedCard} onSwitchMode={() => switchTo("register")} />
            ) : (
              <RegisterForm
                key={`register-${state.username}`}
                className={embeddedCard}
                defaultUsername={state.username}
                onSwitchMode={() => switchTo("login")}
              />
            )}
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
