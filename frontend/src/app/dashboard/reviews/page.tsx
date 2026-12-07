"use client";

import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon, StarIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Review } from "@/lib/api";
import { publicUrl } from "@/lib/profile-text";
import { useCollection, useProfile } from "@/lib/queries";
import { formatRating, reviewDate, reviewStats, reviewsCount } from "@/lib/reviews";
import { cn } from "@/lib/utils";

export default function ReviewsPage() {
  const { data: profile } = useProfile();
  const reviews = useCollection("reviews");
  const blocks = useCollection("blocks").list.data;

  if (!profile || !reviews.list.data || !blocks) return <Skeleton className="h-64 max-w-2xl" />;

  const pending = reviews.list.data.filter((r) => !r.is_approved);
  const approved = reviews.list.data.filter((r) => r.is_approved);
  const stats = reviewStats(approved);
  const onPage = blocks.some((b) => b.type === "reviews" && (b.is_visible ?? true));

  return (
    <>
      <PageHeader
        title="Отзывы"
        description="Отправьте клиенту ссылку: он поставит оценку и напишет пару слов. На странице появятся только те отзывы, которые вы одобрите."
      />
      <div className="flex max-w-2xl flex-col gap-8">
        <ShareLink url={`${publicUrl(profile.username)}/review`} />

        {!onPage && (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-4 text-sm">
            Блока «Отзывы» сейчас нет на странице, поэтому одобренные отзывы никто не увидит.{" "}
            <Link href="/dashboard/builder" className="font-medium underline underline-offset-4">
              Добавить в конструкторе
            </Link>
          </p>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="font-medium">
            Новые <span className="text-muted-foreground">{pending.length || ""}</span>
          </h2>
          {pending.length ? (
            <ul className="flex flex-col gap-3">
              {pending.map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Новых отзывов нет. Как только клиент оставит отзыв по ссылке, он появится здесь.</p>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="flex flex-wrap items-baseline gap-x-3 font-medium">
            На странице
            {stats.average !== null && (
              <span className="flex items-center gap-1 text-sm font-normal text-muted-foreground">
                <StarIcon className="size-3.5 fill-amber-400 text-amber-400" />
                {formatRating(stats.average)} · {reviewsCount(stats.count)}
              </span>
            )}
          </h2>
          {approved.length ? (
            <ul className="flex flex-col gap-3">
              {approved.map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Пока ни одного. Одобрите отзыв, и он появится на странице.</p>
          )}
        </section>
      </div>
    </>
  );
}

function CopyButton({ value, label, done }: { value: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        toast.success(done);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <CheckIcon /> : <CopyIcon />} {label}
    </Button>
  );
}

function ShareLink({ url }: { url: string }) {
  const message = `Спасибо, что выбрали меня! Если не сложно, оставьте, пожалуйста, отзыв — это займёт минуту: ${url}`;
  return (
    <section className="flex flex-col gap-4 rounded-xl border p-5">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">Ссылка для клиентов</p>
        <p className="truncate font-mono text-lg">{url.replace(/^https?:\/\//, "")}</p>
      </div>
      <p className="rounded-lg bg-muted p-3 text-sm">{message}</p>
      <div className="flex flex-wrap gap-2">
        <CopyButton value={url} label="Копировать ссылку" done="Ссылка скопирована" />
        <CopyButton value={message} label="Копировать сообщение" done="Сообщение скопировано: вставьте его в чат с клиентом" />
      </div>
    </section>
  );
}

function ReviewCard({ review }: { review: Review }) {
  const { update, remove } = useCollection("reviews");
  const busy = update.isPending || remove.isPending;
  return (
    <li className={cn("flex flex-col gap-3 rounded-xl border p-4", !review.is_approved && "border-amber-500/40")}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="font-medium">{review.author_name}</span>
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="flex" aria-label={`Оценка ${review.rating} из 5`}>
            {[1, 2, 3, 4, 5].map((i) => (
              <StarIcon key={i} className={cn("size-3.5", i <= review.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30")} />
            ))}
          </span>
          {reviewDate(review.created_at)}
        </span>
      </div>
      <p className="text-sm whitespace-pre-line">{review.text}</p>
      <div className="flex flex-wrap gap-2">
        {review.is_approved ? (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => update.mutate({ id: review.id, is_approved: false })}>
            <EyeOffIcon /> Скрыть со страницы
          </Button>
        ) : (
          <Button size="sm" disabled={busy} onClick={() => update.mutate({ id: review.id, is_approved: true })}>
            <EyeIcon /> Показать на странице
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => {
            if (confirm("Удалить отзыв? Вернуть его будет нельзя.")) remove.mutate(review.id);
          }}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2Icon /> Удалить
        </Button>
      </div>
    </li>
  );
}
