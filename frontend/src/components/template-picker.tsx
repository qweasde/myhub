"use client";

import { CheckIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { exampleByKey } from "@/components/landing/examples-data";
import { Phone } from "@/components/landing/phone";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { TemplateName } from "@/lib/api";
import { useApplyTemplate, useProfile } from "@/lib/queries";
import { cn } from "@/lib/utils";

// Same sets of blocks as backend/apps/profiles/starter_templates.py; previews reuse the landing examples
const TEMPLATES: { name: TemplateName; label: string; hint: string; example: string }[] = [
  { name: "specialist", label: "Специалист", hint: "Прайс, работы, отзывы, адрес и запись", example: "specialist" },
  { name: "developer", label: "Разработчик", hint: "Стек, проекты, GitHub, опыт", example: "developer" },
  { name: "designer", label: "Дизайнер", hint: "Кейсы с обложками и ссылки", example: "designer" },
  { name: "creator", label: "Автор", hint: "Крупные кнопки-ссылки и контакты", example: "photographer" },
  { name: "student", label: "Студент", hint: "Учёба, опыт, навыки, языки", example: "student" },
  { name: "minimal", label: "Визитка", hint: "Фото, пара строк и ссылки", example: "minimal" },
];

export function TemplatePicker({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data: profile } = useProfile();
  // The one that fits: a price list for those who work with clients, a portfolio for a job search
  const [selected, setSelected] = useState<TemplateName>(profile?.goal === "job" ? "developer" : "specialist");
  const apply = useApplyTemplate();

  async function submit() {
    try {
      await apply.mutateAsync(selected);
      toast.success("Шаблон применён");
      onOpenChange(false);
    } catch {
      toast.error("Не удалось применить шаблон");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Шаблон страницы</DialogTitle>
          <DialogDescription>
            Шаблон задаёт тему и набор блоков. Ваши данные не меняются: блоки с заполненными услугами,
            адресом, отзывами и другим, которых нет в шаблоне, останутся на странице. Текстовые блоки переедут в
            конец.
          </DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label="Шаблоны" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {TEMPLATES.map((t) => {
            const active = t.name === selected;
            return (
              <button
                key={t.name}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelected(t.name)}
                className={cn(
                  "flex flex-col items-center gap-3 rounded-xl border p-3 text-left transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50",
                  active && "border-primary bg-muted/50 ring-1 ring-primary",
                )}
              >
                <Phone
                  profile={exampleByKey(t.example).profile}
                  width={136}
                  height={240}
                />
                <span className="flex w-full items-start justify-between gap-2">
                  <span className="flex flex-col">
                    <span className="text-sm font-medium">{t.label}</span>
                    <span className="text-xs text-muted-foreground">{t.hint}</span>
                  </span>
                  {active && <CheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden />}
                </span>
              </button>
            );
          })}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button onClick={submit} disabled={apply.isPending}>
            {apply.isPending ? "Применяем…" : "Применить шаблон"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
