"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { applyAuthErrors } from "@/components/auth/form-errors";
import { TextField } from "@/components/form-fields";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type Me } from "@/lib/api";
import { auth } from "@/lib/auth";
import { useRefreshMe } from "@/lib/session";

// allauth error codes from the provider round trip
const ERRORS: Record<string, string> = {
  cancelled: "Вход через GitHub отменён.",
  denied: "GitHub не дал доступ к аккаунту.",
  signup_closed: "Регистрация сейчас закрыта.",
  not_configured: "Вход через GitHub пока не настроен. Войдите по email и паролю.",
};

const schema = z.object({
  email: z.email("Введите корректный email"),
  username: z
    .string()
    .min(3, "Минимум 3 символа")
    .max(32, "Максимум 32 символа")
    .regex(/^[a-zA-Z0-9_]+$/, "Только латинские буквы, цифры и _"),
});
type Values = z.infer<typeof schema>;

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "signup" };

// An account this fresh was just created by this very GitHub login
const NEW_ACCOUNT_MS = 10 * 60 * 1000;

/** A new account fills in the survey first (it saves to the signed-in user), a returning one goes home */
async function landingFor(): Promise<string> {
  try {
    const me = await api<Me>("/me");
    return Date.now() - new Date(me.date_joined).getTime() < NEW_ACCOUNT_MS ? "/start" : "/dashboard";
  } catch {
    return "/dashboard";
  }
}

/** Where GitHub sends the browser back: finish the login, or ask for what's missing to sign up. */
export function OAuthCallback() {
  const router = useRouter();
  const refreshMe = useRefreshMe();
  const error = useSearchParams().get("error");
  const [state, setState] = useState<State>(() =>
    error ? { kind: "error", message: ERRORS[error] ?? "Не получилось войти через GitHub." } : { kind: "loading" },
  );

  // useRefreshMe() returns a new function every render: run the check once, not on every render
  const started = useRef(false);
  useEffect(() => {
    if (error || started.current) return;
    started.current = true;
    auth
      .session()
      .then(async (res) => {
        if (res.meta?.is_authenticated) {
          await refreshMe();
          router.replace(await landingFor());
        } else if (res.data?.flows?.some((f) => f.id === "provider_signup" && f.is_pending)) {
          setState({ kind: "signup" });
        } else {
          setState({ kind: "error", message: "Сессия входа устарела. Попробуйте ещё раз." });
        }
      })
      .catch(() => setState({ kind: "error", message: "Сервер недоступен. Попробуйте позже." }));
  }, [error, refreshMe, router]);

  if (state.kind === "loading") return <Skeleton className="h-48 w-full rounded-xl" />;
  if (state.kind === "signup") return <ProviderSignupForm />;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Не получилось войти</CardTitle>
        <CardDescription>{state.message}</CardDescription>
      </CardHeader>
      <CardFooter>
        <Link href="/login" className={buttonVariants({ className: "w-full" })}>
          Вернуться ко входу
        </Link>
      </CardFooter>
    </Card>
  );
}

function ProviderSignupForm() {
  const router = useRouter();
  const refreshMe = useRefreshMe();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", username: "" } });

  async function onSubmit({ email, username }: Values) {
    try {
      await auth.providerSignup(email, username);
      await refreshMe();
      router.replace(`/start?username=${encodeURIComponent(username)}`);
    } catch (error) {
      applyAuthErrors(error, form.setError, ["email", "username"]);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Почти готово</CardTitle>
        <CardDescription>GitHub не передал email, или он уже занят. Укажите email и адрес страницы.</CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent>
          <FieldGroup>
            <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
            <TextField control={form.control} name="username" label="Username" autoComplete="username" />
            <FieldError errors={[form.formState.errors.root]} />
          </FieldGroup>
        </CardContent>
        <CardFooter className="mt-6">
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Создаём…" : "Создать профиль"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
