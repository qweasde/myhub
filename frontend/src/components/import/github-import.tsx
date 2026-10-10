"use client";

import { CheckIcon, RefreshCwIcon, StarIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { LinkIcon } from "@/components/link-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, type GitHubAccount } from "@/lib/api";
import { useCollection, useGitHub, useGitHubRepos } from "@/lib/queries";
import { cn } from "@/lib/utils";

const count = new Intl.NumberFormat("ru-RU");
const dateTime = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export function GitHubImport() {
  const { status } = useGitHub();
  const account = status.data?.account;

  return (
    <section className="flex flex-col gap-4 rounded-xl border p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          <LinkIcon icon="github" className="size-5" />
        </span>
        <div>
          <h2 className="font-medium">GitHub</h2>
          <p className="text-sm text-muted-foreground">
            Статистика для блока «GitHub» и импорт репозиториев в проекты. Данные обновляются каждую ночь.
          </p>
        </div>
      </div>
      {status.isPending ? (
        <Skeleton className="h-24" />
      ) : account ? (
        <Connected account={account} />
      ) : (
        <ConnectForm />
      )}
    </section>
  );
}

function ConnectForm() {
  const { connect } = useGitHub();
  const [login, setLogin] = useState("");
  const [error, setError] = useState<string>();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await connect.mutateAsync(login.trim());
      toast.success("GitHub подключён");
    } catch (e) {
      setError(e instanceof ApiError ? (e.fieldErrors.login ?? e.message) : "Сервер недоступен");
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label htmlFor="github-login" className="text-sm font-medium">
        Логин или ссылка на профиль
      </label>
      <div className="flex gap-2">
        <Input
          id="github-login"
          value={login}
          onChange={(e) => {
            setLogin(e.target.value);
            setError(undefined);
          }}
          placeholder="github.com/username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={!!error}
        />
        <Button type="submit" disabled={connect.isPending || !login.trim()}>
          {connect.isPending ? "Проверяем…" : "Подключить"}
        </Button>
      </div>
      {error && <FieldError>{error}</FieldError>}
    </form>
  );
}

function Connected({ account }: { account: GitHubAccount }) {
  const { sync, disconnect } = useGitHub();
  const stats = [
    { label: "репозиториев", value: account.public_repos },
    { label: "звёзд", value: account.total_stars },
    { label: "подписчиков", value: account.followers },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a href={account.html_url} target="_blank" rel="noreferrer" className="font-mono hover:underline">
          github.com/{account.login}
        </a>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => sync.mutate()} disabled={sync.isPending}>
            <RefreshCwIcon className={cn(sync.isPending && "animate-spin")} /> Обновить
          </Button>
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="ghost" size="sm" />}>Отключить</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Отключить GitHub?</AlertDialogTitle>
                <AlertDialogDescription>
                  Блок «GitHub» перестанет показываться. Импортированные проекты останутся.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Отмена</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => disconnect.mutate()}>
                  Отключить
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg bg-muted/50 p-3">
            <dd className="text-2xl font-semibold tabular-nums">{count.format(s.value)}</dd>
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
          </div>
        ))}
      </dl>
      {account.languages.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Языки: {account.languages.map((l) => `${l.name} (${l.repos})`).join(", ")}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        {account.sync_error
          ? `Последнее обновление не удалось: ${account.sync_error}`
          : account.synced_at && `Обновлено ${dateTime.format(new Date(account.synced_at))}`}
      </p>
      <RepoPicker />
    </div>
  );
}

function RepoPicker() {
  const { repos, importRepos } = useGitHubRepos(true);
  const projects = useCollection("projects").list.data;
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const list = repos.data ?? [];
  const available = list.filter((r) => !r.imported);

  function toggle(name: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  async function submit() {
    try {
      const result = await importRepos.mutateAsync([...selected]);
      toast.success(`Добавлено проектов: ${result.created}`);
      setSelected(new Set());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Не удалось импортировать");
    }
  }

  if (repos.isPending) return <Skeleton className="h-40" />;
  if (list.length === 0) {
    return <p className="text-sm text-muted-foreground">В профиле нет своих публичных репозиториев.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium">Репозитории → проекты</h3>
        {available.length > 0 && (
          <button
            type="button"
            className="text-sm text-muted-foreground hover:text-foreground"
            onClick={() =>
              setSelected(selected.size === available.length ? new Set() : new Set(available.map((r) => r.name)))
            }
          >
            {selected.size === available.length ? "Снять выбор" : "Выбрать все"}
          </button>
        )}
      </div>
      <ul className="flex max-h-96 flex-col divide-y overflow-y-auto rounded-lg border">
        {list.map((repo) => (
          <li key={repo.name}>
            <label
              className={cn(
                "flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-muted/40",
                repo.imported && "cursor-default opacity-60 hover:bg-transparent",
              )}
            >
              <input
                type="checkbox"
                className="mt-1 size-4 accent-primary"
                checked={repo.imported || selected.has(repo.name)}
                disabled={repo.imported}
                onChange={() => toggle(repo.name)}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {repo.name}
                  {repo.imported && (
                    <Badge variant="secondary">
                      <CheckIcon /> уже в проектах
                    </Badge>
                  )}
                </span>
                {repo.description && <span className="text-sm text-muted-foreground">{repo.description}</span>}
                <span className="flex items-center gap-3 text-xs text-muted-foreground">
                  {repo.language && <span>{repo.language}</span>}
                  {repo.stars > 0 && (
                    <span className="flex items-center gap-1">
                      <StarIcon className="size-3" aria-hidden /> {repo.stars}
                    </span>
                  )}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          Проектов в профиле: {projects?.length ?? "…"} из 30
        </span>
        <Button onClick={submit} disabled={selected.size === 0 || importRepos.isPending}>
          {importRepos.isPending ? "Импортируем…" : `Добавить в проекты${selected.size ? ` (${selected.size})` : ""}`}
        </Button>
      </div>
    </div>
  );
}
