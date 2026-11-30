"use client";

import { CheckIcon, StarIcon } from "lucide-react";
import { useState } from "react";
import { api, ApiError, json } from "@/lib/api";
import { cn } from "@/lib/utils";

const LABELS = ["", "Плохо", "Так себе", "Нормально", "Хорошо", "Отлично"];

// Plain inputs on the theme's own colors (bg-card, border): the form sits inside the page's theme
const field =
  "w-full rounded-xl border bg-card px-3.5 py-2.5 text-base text-card-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-profile-accent/60";

/** A client's review for /@username/review. It reaches the page after the owner approves it. */
export function ReviewForm({ username, cardClassName }: { username: string; cardClassName?: string }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!rating) {
      setErrors({ rating: "Поставьте оценку" });
      return;
    }
    setSending(true);
    setErrors({});
    try {
      await api(
        `/profiles/${encodeURIComponent(username)}/reviews`,
        json("POST", { author_name: name, rating, text, website }),
      );
      setSent(true);
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setErrors({ form: "Слишком много отзывов с этого устройства. Попробуйте через час." });
      } else if (error instanceof ApiError && error.status === 400) {
        setErrors(error.fieldErrors);
      } else {
        setErrors({ form: "Не получилось отправить. Проверьте интернет и попробуйте ещё раз." });
      }
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className={cn("flex flex-col items-center gap-3 p-6 text-center", cardClassName)}>
        <span className="flex size-12 items-center justify-center rounded-full bg-profile-accent text-profile-accent-foreground">
          <CheckIcon className="size-6" />
        </span>
        <p className="text-lg font-semibold">Спасибо за отзыв!</p>
        <p className="text-sm text-muted-foreground">Он появится на странице, когда специалист его посмотрит.</p>
      </div>
    );
  }

  const shown = hover || rating;
  return (
    <form onSubmit={submit} noValidate className={cn("flex flex-col gap-5 p-5", cardClassName)}>
      <fieldset className="flex flex-col items-center gap-2">
        <legend className="mb-2 w-full text-center font-medium">Как всё прошло?</legend>
        <div className="flex gap-1" role="radiogroup" aria-label="Оценка" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} из 5: ${LABELS[value]}`}
              onClick={() => setRating(value)}
              onMouseEnter={() => setHover(value)}
              className="rounded-lg p-1 outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-profile-accent/60"
            >
              <StarIcon
                className={cn("size-9", value <= shown ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")}
              />
            </button>
          ))}
        </div>
        <span className={cn("min-h-5 text-sm", errors.rating ? "text-red-500" : "text-muted-foreground")}>
          {errors.rating || LABELS[shown]}
        </span>
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Ваше имя</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 60))}
          autoComplete="given-name"
          placeholder="Например, Ольга"
          className={field}
          aria-invalid={!!errors.author_name}
        />
        {errors.author_name && <span className="text-sm text-red-500">{errors.author_name}</span>}
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Отзыв</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 1000))}
          rows={4}
          placeholder="Что понравилось, что запомнилось"
          className={cn(field, "resize-none")}
          aria-invalid={!!errors.text}
        />
        {errors.text && <span className="text-sm text-red-500">{errors.text}</span>}
      </label>

      {/* Honeypot: off-screen and skipped by keyboard, so only bots fill it in */}
      <input
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="absolute -left-[9999px] size-px opacity-0"
      />

      {errors.form && <p className="text-sm text-red-500">{errors.form}</p>}
      <button
        type="submit"
        disabled={sending}
        data-shape
        className="flex h-12 items-center justify-center rounded-full bg-profile-accent px-6 font-medium text-profile-accent-foreground transition-opacity disabled:opacity-60"
      >
        {sending ? "Отправляем…" : "Отправить отзыв"}
      </button>
      <p className="text-center text-xs text-muted-foreground">Отзыв появится на странице после проверки специалистом</p>
    </form>
  );
}
