"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileTextIcon, UploadIcon } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { api, ApiError, json, type ApplyResult, type ResumeImport } from "@/lib/api";
import { LEVEL_LABELS } from "@/lib/resume";
import { cn } from "@/lib/utils";

// The draft shape mirrors apps/importer/parser.py SCHEMA
type Draft = {
  profile: Record<"display_name" | "profession" | "bio" | "location" | "website" | "contact_email", string>;
  experience: { position: string; company: string; location: string; start: string; end: string; description: string }[];
  education: { institution: string; degree: string; field: string; start_year: number; end_year: number }[];
  languages: { name: string; level: keyof typeof LEVEL_LABELS }[];
  skills: string[];
  projects: { title: string; description: string; technologies: string[]; url: string }[];
  links: { title: string; url: string }[];
  /** Full "Обо мне" text from hh.ru resumes; becomes a text block on the page */
  about?: string;
};
type Section = keyof Draft;

const SECTIONS: { key: Section; label: string }[] = [
  { key: "profile", label: "Профиль" },
  { key: "about", label: "Текст «Обо мне»" },
  { key: "experience", label: "Опыт работы" },
  { key: "education", label: "Образование" },
  { key: "languages", label: "Языки" },
  { key: "skills", label: "Навыки" },
  { key: "projects", label: "Проекты" },
  { key: "links", label: "Ссылки" },
];

const PROFILE_LABELS: Record<keyof Draft["profile"], string> = {
  display_name: "Имя",
  profession: "Профессия",
  bio: "О себе",
  location: "Город",
  website: "Сайт",
  contact_email: "Email",
};

function sectionSize(draft: Draft, key: Section) {
  if (key === "profile") return Object.values(draft.profile).filter(Boolean).length;
  if (key === "about") return draft.about?.trim() ? 1 : 0;
  return draft[key]?.length ?? 0;
}

export function ResumeImportCard() {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [jobId, setJobId] = useState<number>();

  const upload = useMutation({
    mutationFn: (file: File) => {
      const body = new FormData();
      body.append("file", file);
      return api<ResumeImport>("/me/import/resume", { method: "POST", body });
    },
    onSuccess: (job) => setJobId(job.id),
    onError: (e) =>
      toast.error(e instanceof ApiError ? (e.fieldErrors.file ?? e.message) : "Не удалось загрузить файл"),
  });

  // Parsing takes 20-60 s in the background: poll until it is done
  const job = useQuery({
    queryKey: ["me", "resume-import", jobId],
    queryFn: () => api<ResumeImport>(`/me/import/resume/${jobId}`),
    enabled: jobId !== undefined,
    refetchInterval: (query) => (query.state.data?.status === "pending" ? 2000 : false),
  });

  const status = job.data?.status;
  const reset = () => {
    setJobId(undefined);
    if (input.current) input.current.value = "";
  };

  return (
    <section className="flex flex-col gap-4 rounded-xl border p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          <FileTextIcon className="size-5" />
        </span>
        <div>
          <h2 className="font-medium">Резюме в PDF</h2>
          <p className="text-sm text-muted-foreground">
            Загрузите резюме с hh.ru: на странице резюме нажмите «Скачать» и выберите PDF. Мы разберём его на опыт,
            образование, навыки и ссылки, а перед сохранением покажем, что нашлось.
          </p>
        </div>
      </div>

      <input
        ref={input}
        type="file"
        accept="application/pdf"
        className="sr-only"
        aria-label="PDF-файл резюме"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload.mutate(file);
        }}
      />

      {!jobId || status === "failed" ? (
        <div className="flex flex-col items-start gap-2">
          {status === "failed" && <p className="text-sm text-destructive">{job.data?.error}</p>}
          <Button onClick={() => input.current?.click()} disabled={upload.isPending}>
            <UploadIcon /> {upload.isPending ? "Загружаем…" : "Выбрать PDF"}
          </Button>
          <p className="text-xs text-muted-foreground">
            PDF до 10 МБ. Сам файл не сохраняется, только то, что вы добавите в профиль.
          </p>
        </div>
      ) : status === "done" && job.data?.draft ? (
        <DraftReview jobId={jobId} draft={job.data.draft as Draft} onDone={reset} queryClient={queryClient} />
      ) : (
        <div className="flex items-center gap-3 rounded-lg bg-muted/50 p-4 text-sm" role="status">
          <span className="size-4 animate-spin rounded-full border-2 border-foreground/20 border-t-foreground" />
          Читаем «{job.data?.filename ?? "резюме"}». Обычно это занимает до минуты.
        </div>
      )}
    </section>
  );
}

function DraftReview({
  jobId,
  draft,
  onDone,
  queryClient,
}: {
  jobId: number;
  draft: Draft;
  onDone: () => void;
  queryClient: ReturnType<typeof useQueryClient>;
}) {
  const found = SECTIONS.filter((s) => sectionSize(draft, s.key) > 0);
  const [selected, setSelected] = useState<Set<Section>>(new Set(found.map((s) => s.key)));
  const [overwrite, setOverwrite] = useState(false);

  const apply = useMutation({
    mutationFn: () =>
      api<ApplyResult>(
        `/me/import/resume/${jobId}/apply`,
        json("POST", { sections: [...selected], overwrite_profile: overwrite }),
      ),
    onSuccess: async (result) => {
      const total = Object.values(result).reduce((a, b) => a + b, 0);
      toast.success(total ? `Готово: добавлено записей ${total}` : "Новых данных не нашлось, всё уже есть в профиле");
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      onDone();
    },
    onError: (e) => toast.error(e.message || "Не удалось сохранить"),
  });

  if (found.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 text-sm">
        <p>В файле не нашлось данных для профиля. Возможно, это скан без текста.</p>
        <Button variant="outline" onClick={onDone}>
          Загрузить другой файл
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y rounded-lg border">
        {found.map(({ key, label }) => (
          <li key={key} className="flex flex-col gap-2 p-4">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span className="font-medium">
                {label} <span className="text-muted-foreground tabular-nums">· {sectionSize(draft, key)}</span>
              </span>
              <Switch
                checked={selected.has(key)}
                onCheckedChange={(on) =>
                  setSelected((prev) => {
                    const next = new Set(prev);
                    if (on) next.add(key);
                    else next.delete(key);
                    return next;
                  })
                }
              />
            </label>
            <div className={cn("text-sm text-muted-foreground", !selected.has(key) && "opacity-50")}>
              <SectionPreview draft={draft} section={key} />
            </div>
            {key === "profile" && selected.has("profile") && (
              <label className="flex items-center gap-2 text-sm">
                <Switch size="sm" checked={overwrite} onCheckedChange={setOverwrite} />
                Заменить уже заполненные поля профиля
              </label>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Записи добавляются к существующим, дубликаты пропускаются. Всё можно поправить потом в разделах кабинета.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => apply.mutate()} disabled={selected.size === 0 || apply.isPending}>
          {apply.isPending ? "Сохраняем…" : "Добавить в профиль"}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Отмена
        </Button>
      </div>
    </div>
  );
}

function SectionPreview({ draft, section }: { draft: Draft; section: Section }) {
  switch (section) {
    case "profile":
      return (
        <dl className="grid gap-1 sm:grid-cols-[8rem_1fr]">
          {(Object.keys(PROFILE_LABELS) as (keyof Draft["profile"])[])
            .filter((k) => draft.profile[k])
            .map((k) => (
              <div key={k} className="contents">
                <dt>{PROFILE_LABELS[k]}</dt>
                <dd className="line-clamp-3 text-foreground">{draft.profile[k]}</dd>
              </div>
            ))}
        </dl>
      );
    case "about":
      return (
        <>
          <p className="line-clamp-4 whitespace-pre-line text-foreground">{draft.about}</p>
          <p className="mt-1 text-xs">Добавится на страницу отдельным текстовым блоком</p>
        </>
      );
    case "experience":
      return (
        <ul className="flex flex-col gap-1">
          {draft.experience.map((job, i) => (
            <li key={i}>
              <span className="text-foreground">{job.position}</span>, {job.company}
              {job.start && ` · ${job.start} — ${job.end || "сейчас"}`}
            </li>
          ))}
        </ul>
      );
    case "education":
      return (
        <ul className="flex flex-col gap-1">
          {draft.education.map((item, i) => (
            <li key={i}>
              <span className="text-foreground">{item.institution}</span>
              {[item.degree, item.field].filter(Boolean).length > 0 && `, ${[item.degree, item.field].filter(Boolean).join(", ")}`}
            </li>
          ))}
        </ul>
      );
    case "languages":
      return <p>{draft.languages.map((l) => `${l.name} (${LEVEL_LABELS[l.level] ?? l.level})`).join(", ")}</p>;
    case "skills":
      return <p>{draft.skills.join(", ")}</p>;
    case "projects":
      return <p>{draft.projects.map((p) => p.title).join(", ")}</p>;
    case "links":
      return (
        <ul className="flex flex-col gap-0.5">
          {draft.links.map((l, i) => (
            <li key={i} className="truncate">
              {l.title}: <span className="font-mono text-xs">{l.url}</span>
            </li>
          ))}
        </ul>
      );
  }
}
