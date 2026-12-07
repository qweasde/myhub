"use client";

import { GitHubImport } from "@/components/import/github-import";
import { ResumeImportCard } from "@/components/import/resume-import";
import { PageHeader } from "@/components/page-header";
import { useSphere } from "@/lib/use-sphere";

export default function ImportPage() {
  const { sections } = useSphere();
  return (
    <>
      <PageHeader
        title="Импорт"
        description="Заполните профиль из готовых данных вместо ручного ввода."
      />
      <div className="flex max-w-2xl flex-col gap-6">
        {sections.has("import") && <ResumeImportCard />}
        {sections.has("github") && <GitHubImport />}
      </div>
    </>
  );
}
