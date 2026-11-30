"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PencilIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { ConfirmDelete } from "@/components/confirm-delete";
import { applyApiErrors } from "@/components/form-errors";
import { TextField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { DragHandle, SortableList } from "@/components/sortable-list";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { Service } from "@/lib/api";
import { formatDuration, formatPrice } from "@/lib/contacts";
import { useCollection } from "@/lib/queries";
import { useSphere } from "@/lib/use-sphere";

const PRICE_TYPES = [
  { value: "fixed", label: "Цена" },
  { value: "from", label: "От" },
  { value: "negotiable", label: "По договорённости" },
] as const;

// Number inputs stay strings in the form (shared TextField needs one value type); converted on submit
const optionalNumber = (max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) <= max), message);
const toNumber = (v: string) => (v.trim() === "" ? null : Number(v));

const schema = z
  .object({
    title: z.string().trim().min(1, "Введите название").max(100, "Максимум 100 символов"),
    price_type: z.enum(["fixed", "from", "negotiable"]),
    price: optionalNumber(100_000_000, "Только цифры, без пробелов и ₽"),
    duration: optionalNumber(1440, "Укажите минуты, например 60"),
    description: z.string().max(500, "Максимум 500 символов"),
    category: z.string().max(60, "Максимум 60 символов"),
  })
  .refine((v) => v.price_type === "negotiable" || v.price.trim() !== "", {
    path: ["price"],
    message: "Укажите цену или выберите «По договорённости»",
  });
type Values = z.infer<typeof schema>;
const FIELDS = ["title", "price_type", "price", "duration", "description", "category"] as const;

const toValues = (s?: Service): Values => ({
  title: s?.title ?? "",
  price_type: s?.price_type ?? "fixed",
  price: s?.price != null ? String(s.price) : "",
  duration: s?.duration != null ? String(s.duration) : "",
  description: s?.description ?? "",
  category: s?.category ?? "",
});

export default function ServicesPage() {
  const services = useCollection("services");
  // undefined: closed, null: creating, Service: editing
  const [editing, setEditing] = useState<Service | null | undefined>(undefined);
  const categories = [...new Set((services.list.data ?? []).map((s) => s.category).filter(Boolean))] as string[];

  return (
    <>
      <PageHeader
        title="Услуги и цены"
        description="Ваш прайс-лист. Порядок меняется перетаскиванием, группы задаются полем «Раздел»."
        action={
          <Button onClick={() => setEditing(null)}>
            <PlusIcon /> Добавить услугу
          </Button>
        }
      />
      <div className="max-w-2xl">
        {services.list.data ? (
          services.list.data.length ? (
            <SortableList
              items={services.list.data}
              onReorder={(ids) => services.reorder.mutate(ids)}
              renderItem={(service) => (
                <div className="flex items-center gap-3 rounded-lg border bg-card p-3">
                  <DragHandle />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{service.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[service.category, formatDuration(service.duration), service.description]
                        .filter(Boolean)
                        .join(" · ") || "Без описания"}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-medium tabular-nums">{formatPrice(service)}</span>
                  <Button variant="ghost" size="icon-sm" aria-label="Редактировать" onClick={() => setEditing(service)}>
                    <PencilIcon />
                  </Button>
                  <ConfirmDelete title={service.title} onConfirm={() => services.remove.mutate(service.id)} />
                </div>
              )}
            />
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-center">
              <p className="text-sm text-muted-foreground">
                Добавьте услуги, которые вы оказываете, и их стоимость. Клиенты видят прайс сразу под вашим именем.
              </p>
              <Button variant="outline" onClick={() => setEditing(null)}>
                <PlusIcon /> Первая услуга
              </Button>
            </div>
          )
        ) : (
          <Skeleton className="h-40" />
        )}
      </div>
      {editing !== undefined && (
        <ServiceDialog
          key={editing?.id ?? "new"}
          service={editing ?? undefined}
          categories={categories}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}

function ServiceDialog({
  service,
  categories,
  onClose,
}: {
  service?: Service;
  categories: string[];
  onClose: () => void;
}) {
  const { create, update } = useCollection("services");
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(service) });
  const { copy } = useSphere();
  const priceType = useWatch({ control: form.control, name: "price_type" });

  async function onSubmit(raw: Values) {
    const values = { ...raw, price: toNumber(raw.price), duration: toNumber(raw.duration) };
    try {
      if (service) await update.mutateAsync({ id: service.id, ...values });
      else await create.mutateAsync(values);
      onClose();
    } catch (error) {
      applyApiErrors(error, form.setError, FIELDS);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{service ? "Редактировать услугу" : "Новая услуга"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <FieldGroup>
            <TextField control={form.control} name="title" label="Название" placeholder={copy.servicePlaceholder} />
            <Controller
              control={form.control}
              name="price_type"
              render={({ field }) => (
                <Field>
                  <FieldLabel>Стоимость</FieldLabel>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Тип цены">
                    {PRICE_TYPES.map((t) => (
                      <Button
                        key={t.value}
                        type="button"
                        size="sm"
                        role="radio"
                        aria-checked={field.value === t.value}
                        variant={field.value === t.value ? "default" : "outline"}
                        onClick={() => field.onChange(t.value)}
                      >
                        {t.label}
                      </Button>
                    ))}
                  </div>
                </Field>
              )}
            />
            {priceType !== "negotiable" && (
              <Controller
                control={form.control}
                name="price"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="price">Цена, ₽</FieldLabel>
                    <Input
                      {...field}
                      id="price"
                      inputMode="numeric"
                      placeholder="4500"
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            )}
            <Controller
              control={form.control}
              name="duration"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="duration">Длительность, минут</FieldLabel>
                  <Input {...field} id="duration" inputMode="numeric" placeholder="60" aria-invalid={fieldState.invalid} />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <TextField
              control={form.control}
              name="description"
              label="Описание"
              multiline
              placeholder="Что входит, кому подходит"
            />
            <div className="flex flex-col gap-2">
              <TextField control={form.control} name="category" label="Раздел прайса" placeholder="Например, «Гигиена»" />
              {categories.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => form.setValue("category", c)}
                      className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <FieldError errors={[form.formState.errors.root]} />
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Отмена
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Сохраняем…" : "Сохранить"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
