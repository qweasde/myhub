"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { applyAuthErrors } from "@/components/auth/form-errors";
import { GitHubButton } from "@/components/auth/github-button";
import { TextField } from "@/components/form-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldDescription, FieldError, FieldGroup } from "@/components/ui/field";
import { auth } from "@/lib/auth";
import { useUsernameCheck } from "@/lib/queries";
import { useRefreshMe } from "@/lib/session";

const schema = z.object({
  email: z.email("Введите корректный email"),
  username: z
    .string()
    .min(3, "Минимум 3 символа")
    .max(32, "Максимум 32 символа")
    .regex(/^[a-zA-Z0-9_]+$/, "Только латинские буквы, цифры и _"),
  password: z.string().min(8, "Минимум 8 символов"),
});
type Values = z.infer<typeof schema>;

type Props = {
  className?: string;
  /** Prefill from the address field on the landing page */
  defaultUsername?: string;
  /** In the landing dialog: switch to sign-in in place instead of going to /login */
  onSwitchMode?: () => void;
};

export function RegisterForm({ className, defaultUsername = "", onSwitchMode }: Props) {
  const router = useRouter();
  const refreshMe = useRefreshMe();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", username: defaultUsername, password: "" },
  });
  const typed = useWatch({ control: form.control, name: "username" });
  const username = typed.toLowerCase() || "username";
  const check = useUsernameCheck(typed);

  async function onSubmit({ email, username, password }: Values) {
    try {
      await auth.signup(email, username, password);
      await refreshMe();
      toast.success("Аккаунт создан. Мы отправили письмо для подтверждения email.");
      router.replace("/dashboard");
    } catch (error) {
      applyAuthErrors(error, form.setError, ["email", "username", "password"]);
    }
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Создать профиль</CardTitle>
        <CardDescription>Займите свой адрес на MyHub</CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent>
          <FieldGroup>
            <GitHubButton />
            <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
            <div className="flex flex-col gap-2">
              <TextField control={form.control} name="username" label="Username" autoComplete="username" />
              <FieldDescription className="flex flex-wrap items-center gap-x-2" aria-live="polite">
                <span className="font-mono">myhub.site/@{username}</span>
                {check && (
                  <span className={check.available ? "text-emerald-700" : "text-destructive"}>
                    {check.available ? "свободен" : check.reason}
                  </span>
                )}
              </FieldDescription>
            </div>
            <TextField
              control={form.control}
              name="password"
              label="Пароль"
              type="password"
              autoComplete="new-password"
            />
            <FieldError errors={[form.formState.errors.root]} />
          </FieldGroup>
        </CardContent>
        <CardFooter className="mt-6 flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Создаём…" : "Зарегистрироваться"}
          </Button>
          <p className="text-sm text-muted-foreground">
            Уже есть аккаунт?{" "}
            {onSwitchMode ? (
              <button type="button" onClick={onSwitchMode} className="text-foreground hover:underline">
                Войти
              </button>
            ) : (
              <Link href="/login" className="text-foreground hover:underline">
                Войти
              </Link>
            )}
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
