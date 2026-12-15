"use client";

import { useId } from "react";
import { Search, X, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Metric = {
  label: string;
  value: string;
  icon: LucideIcon;
  tone?: "success" | "destructive" | "warning";
};

export function Metrics({ items }: { items: Metric[] }) {
  return (
    <dl
      className={cn(
        "grid gap-px overflow-hidden rounded-lg border bg-border",
        items.length === 3
          ? "grid-cols-3"
          : items.length === 4
            ? "grid-cols-2 lg:grid-cols-4"
            : "grid-cols-2 lg:grid-cols-5",
      )}
    >
      {items.map(({ label, value, icon: Icon, tone }, index) => (
        <div
          key={label}
          className={cn(
            "flex min-w-0 items-center gap-3 bg-card p-3 sm:p-5",
            index === 4 &&
              "col-span-2 lg:col-span-1 max-lg:justify-center max-lg:[&>div:last-child]:flex-row max-lg:[&>div:last-child]:items-center max-lg:[&>div:last-child]:gap-3",
          )}
        >
          <div className="flex h-full min-w-0 flex-col justify-between gap-1">
            <dt className="text-xs font-medium text-muted-foreground sm:text-sm">
              <Icon aria-hidden className="me-2 hidden size-4 xl:inline" />
              {label}
            </dt>
            <dd
              className={cn(
                "text-lg font-semibold tracking-tight tabular-nums sm:text-xl 2xl:text-2xl wrap-anywhere",
                tone === "warning" && "text-warning",
                tone === "success" && "text-success",
                tone === "destructive" && "text-destructive",
              )}
            >
              {value}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

export function ListSearch({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
}) {
  const id = useId();
  const t = useTranslations("catalogUI");
  return (
    <Field className="relative min-w-0">
      <FieldLabel className="sr-only" htmlFor={id}>
        {label}
      </FieldLabel>
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          className="h-10 rounded-xl ps-9 pe-9"
          placeholder={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {value && (
          <Button
            type="button"
            variant="ghost"
            className="absolute end-1 top-1 size-8"
            aria-label={t("clear")}
            onClick={() => {
              onChange("");
              document.getElementById(id)?.focus();
            }}
          >
            <X />
          </Button>
        )}
      </div>
    </Field>
  );
}
