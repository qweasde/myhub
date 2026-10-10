"use client";

import { ArrowRightIcon, CheckIcon, XIcon } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useAuthDialog } from "@/components/landing/auth-dialog";
import { btn } from "@/components/landing/styles";
import { useUsernameCheck } from "@/lib/queries";
import { cn } from "@/lib/utils";

// Same rules as the sign-up form
const USERNAME = /^[a-zA-Z0-9_]{3,32}$/;

/** "myhub.site/@____ [Создать]": opens sign-up with the address already filled in. */
export function ClaimForm({ className, dark }: { className?: string; dark?: boolean }) {
  const openAuth = useAuthDialog();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const check = useUsernameCheck(value.trim().replace(/^@/, ""));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const username = value.trim().replace(/^@/, "");
    if (username && !USERNAME.test(username)) {
      setError("От 3 до 32 символов: латинские буквы, цифры и _");
      return;
    }
    setError("");
    openAuth("register", username);
  }

  return (
    <form onSubmit={submit} noValidate className={cn("w-full max-w-md", className)}>
      <label htmlFor={inputId} className="sr-only">
        Желаемый адрес страницы
      </label>
      {/* The whole pill acts as the field: a press on the prefix or padding focuses the input */}
      <div
        onMouseDown={(e) => {
          const target = e.target as HTMLElement;
          if (target === inputRef.current || target.closest("button")) return;
          e.preventDefault();
          inputRef.current?.focus();
        }}
        className={cn(
          "relative flex h-14 cursor-text items-center rounded-full p-1.5 pl-5 focus-within:ring-3 focus-within:ring-cobalt/40",
          dark ? "glass-dark" : "glass",
        )}
      >
        <span className={cn("font-mono text-sm select-none", dark ? "text-white/60" : "text-ink/55")}>myhub.site/@</span>
        <input
          ref={inputRef}
          id={inputId}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError("");
          }}
          placeholder="ваше_имя"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={cn(
            "h-full min-w-0 flex-1 bg-transparent font-mono text-base outline-none sm:text-sm",
            dark ? "text-white placeholder:text-white/35" : "text-ink placeholder:text-ink/35",
          )}
        />
        <button
          type="submit"
          className={cn(btn.primary, "h-11 px-5", dark && "bg-lime text-ink hover:shadow-[0_14px_36px_-10px_rgb(205_242_74/0.6)]")}
        >
          Создать
          <ArrowRightIcon />
        </button>
      </div>
      {/* One line under the field: a submit error, else the live availability check */}
      <p id={`${inputId}-error`} role="status" aria-live="polite" className="mt-2 flex min-h-5 items-center gap-1.5 pl-5 text-sm">
        {error ? (
          <span className={dark ? "text-[#ffb199]" : "text-[#c2410c]"}>{error}</span>
        ) : check ? (
          check.available ? (
            <span className={cn("flex items-center gap-1.5", dark ? "text-lime" : "text-[#1f7a4a]")}>
              <CheckIcon className="size-4" aria-hidden />
              Адрес myhub.site/@{check.username} свободен
            </span>
          ) : (
            <span className={cn("flex items-center gap-1.5", dark ? "text-[#ffb199]" : "text-[#c2410c]")}>
              <XIcon className="size-4" aria-hidden />
              {check.reason}
            </span>
          )
        ) : null}
      </p>
    </form>
  );
}
