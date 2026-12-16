"use client";

import { useId, type ComponentProps } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronsUpDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AdStatus } from "@/components/AdStatus";
import { ProductThumbnail, productImages } from "@/components/ProductThumbnail";
import { formatCurrency } from "@/lib/format";
import { toMetric } from "@/lib/metrics";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Product, Ad } from "@/lib/api";

type Choice = { value: string; label: string; ad?: Ad; product?: Product };

function ProductLabel({ product, compact = false }: { product: Product; compact?: boolean }) {
  const t = useTranslations("orderForm");
  return (
    <>
      <ProductThumbnail urls={productImages(product.images)} className="size-9" />
      <span className="flex min-w-0 flex-1 flex-col text-start">
        <bdi className={compact ? "truncate font-medium" : "font-medium wrap-anywhere"}>
          {product.name}
        </bdi>
        {product.stockQuantity != null && (
          <span className="text-xs text-muted-foreground">
            {t("availableStock", { count: product.stockQuantity })}
          </span>
        )}
      </span>
    </>
  );
}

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
  const selected: Choice | null = options.find((option) => option.value === value) ??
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
          render={<Button type="button" variant="outline" className={`w-full min-w-0 justify-between font-normal ${selected?.product ? "h-13 px-2" : "h-9"}`} />}
        >
          {selected?.product ? (
            <ProductLabel product={selected.product} compact />
          ) : (
            <span className="truncate">{selected?.label ?? ti("selectProduct")}</span>
          )}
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
                    {option.product ? (
                      <ProductLabel product={option.product} />
                    ) : (
                      <bdi className="min-w-0 flex-1 wrap-anywhere">{option.label}</bdi>
                    )}
                    {option.ad && <AdStatus ad={option.ad} />}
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

export function AdChoice({ ads, emptyLabel, showSummary, ...props }: Props & { ads?: Ad[]; emptyLabel?: string; showSummary?: boolean }) {
  const t = useTranslations("integration");
  const locale = useLocale();
  const options: Choice[] = (ads ?? []).map((ad) => ({
    ad,
    value: String(ad.id), label: ad.adName || ad.externalAdId || "#" + ad.id,
  }));
  if (emptyLabel) options.unshift({ value: "", label: emptyLabel });
  const picker = <SearchChoice {...props} options={options} />;
  if (!showSummary) return picker;

  const ad = ads?.find((item) => String(item.id) === props.value);
  const spend = toMetric(ad?.totalSpend);
  return (
    <div className="grid min-w-0 items-end gap-3 sm:col-span-full sm:grid-cols-2">
      {picker}
      <div aria-live="polite" className="empty:hidden">
        {ad && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2">
            <div>
              <p className="text-xs text-muted-foreground">{t("adSpendSinceSync")}</p>
              <bdi dir="ltr" className="font-semibold tabular-nums">
                {spend === undefined ? "—" : formatCurrency(spend, locale)}
              </bdi>
            </div>
            <AdStatus ad={ad} />
          </div>
        )}
      </div>
    </div>
  );
}

export function ProductChoice({ products, ...props }: Props & { products: Product[] }) {
  const t = useTranslations("orderForm");
  return <SearchChoice {...props} required options={products.map((product) => ({
    product,
    value: String(product.id),
    label: product.stockQuantity == null ? product.name : product.name + " · " + t("availableStock", { count: product.stockQuantity }),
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
