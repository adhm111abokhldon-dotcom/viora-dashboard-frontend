"use client";

import { useId, type ComponentProps } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronsUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Product, Ad } from "@/lib/api";

type Choice = { value: string; label: string };

export function SearchChoice({ label, options, value, onChange, fallback, disabled, required, className }: {
  label: string;
  options: Choice[];
  value: string;
  onChange: (value: string) => void;
  fallback?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}) {
  const id = useId();
  const t = useTranslations("catalogUI");
  const tc = useTranslations("common");
  const ti = useTranslations("integration");
  const selected = options.find((option) => option.value === value) ??
    (value ? { value, label: fallback || value } : null);
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Combobox.Root<Choice>
        items={options}
        value={selected}
        required={required}
        disabled={disabled}
        isItemEqualToValue={(a, b) => a.value === b.value}
        onValueChange={(item) => { if (item && item.value !== value) onChange(item.value); }}
      >
        <Combobox.Trigger
          id={id}
          render={<Button type="button" variant="outline" className="h-9 w-full min-w-0 justify-between font-normal" />}
        >
          <span className="truncate">{selected?.label ?? ti("selectProduct")}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner align="start" sideOffset={5} className="z-50 w-[max(15rem,var(--anchor-width))] max-w-[90vw]">
            <Combobox.Popup className="rounded-lg border bg-popover p-2 text-sm text-popover-foreground shadow-sm">
              <Combobox.Input render={<Input />} aria-label={label} placeholder={tc("search")} />
              <Combobox.Empty className="text-center text-muted-foreground not-empty:py-4">{t("empty")}</Combobox.Empty>
              <Combobox.List className="mt-1 max-h-[min(16rem,40vh)] overflow-y-auto overscroll-contain">
                {(option: Choice) => (
                  <Combobox.Item key={option.value} value={option} className="flex cursor-pointer items-center justify-between gap-2 rounded-md p-2 outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground">
                    <span className="wrap-anywhere">{option.label}</span>
                    <Combobox.ItemIndicator><Check className="size-4" /></Combobox.ItemIndicator>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    </Field>
  );
}

type Props = Omit<ComponentProps<typeof SearchChoice>, "options">;

export function AdChoice({ ads, emptyLabel, ...props }: Props & { ads?: Ad[]; emptyLabel?: string }) {
  const options = (ads ?? []).map((ad) => ({
    value: String(ad.id), label: ad.adName || ad.externalAdId || "#" + ad.id,
  }));
  if (emptyLabel) options.unshift({ value: "", label: emptyLabel });
  return <SearchChoice {...props} options={options} />;
}

export function ProductChoice({ products, ...props }: Props & { products: Product[] }) {
  const t = useTranslations("orderForm");
  return <SearchChoice {...props} required options={products.map(({ id, name, stockQuantity }) => ({
    value: String(id),
    label: stockQuantity == null ? name : name + " · " + t("availableStock", { count: stockQuantity }),
  }))} />;
}

export function FormInput({ label, fieldClass, ...props }: ComponentProps<typeof Input> & { label: string; fieldClass?: string }) {
  const id = useId();
  return (
    <Field className={fieldClass}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} {...props} />
    </Field>
  );
}
