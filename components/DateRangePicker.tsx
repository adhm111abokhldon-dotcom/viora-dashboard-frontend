"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays } from "lucide-react";
import type { DateRange as DayPickerRange } from "react-day-picker";
import { arSA, enUS } from "react-day-picker/locale";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { formatWindow, type DateWindow } from "@/lib/date-range";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/hooks/use-media-query";

interface DateRangePickerProps {
  value: DateWindow | null;
  onChange: (value: DateWindow) => void;
  /** Trigger text when there is no window (e.g. "All time"). */
  emptyLabel?: string;
  /** Highlights the trigger when this picker owns the current selection. */
  active?: boolean;
  allowFuture?: boolean;
  className?: string;
}

/**
 * Selection happens in a draft and only commits on Apply, so a half-picked
 * range never fires API requests.
 */
export function DateRangePicker({
  value,
  onChange,
  emptyLabel,
  active = false,
  allowFuture = false,
  className,
}: DateRangePickerProps) {
  const t = useTranslations("dateRange");
  const locale = useLocale();
  const isWide = useMediaQuery("(min-width: 640px)");

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DayPickerRange | undefined>();

  function handleOpenChange(next: boolean) {
    if (next) setDraft(value ?? undefined);
    setOpen(next);
  }

  function apply() {
    if (!draft?.from) return;
    onChange({ from: draft.from, to: draft.to ?? draft.from });
    setOpen(false);
  }

  // With two months, end on the selected month so the past is visible, not next month.
  const anchor = draft?.to ?? value?.to ?? new Date();
  const defaultMonth = isWide
    ? new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1)
    : anchor;

  const label = formatWindow(value, locale) ?? emptyLabel ?? t("choose");
  const draftLabel = formatWindow(draft, locale);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant={active ? "default" : "outline"}
            className={cn("justify-start gap-2", className)}
          >
            <CalendarDays className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{label}</span>
          </Button>
        }
      />

      <PopoverContent
        align="end"
        className="w-auto max-w-[calc(100vw-2rem)] p-0"
      >
        <Calendar
          mode="range"
          numberOfMonths={isWide ? 2 : 1}
          selected={draft}
          onSelect={setDraft}
          defaultMonth={defaultMonth}
          disabled={allowFuture ? undefined : { after: new Date() }}
          locale={locale === "ar" ? arSA : enUS}
          dir={locale === "ar" ? "rtl" : "ltr"}
        />

        <div className="flex items-center justify-between gap-3 border-t p-3">
          <p className="min-w-0 truncate text-xs text-muted-foreground">
            {draftLabel ?? t("pickHint")}
          </p>

          <div className="flex shrink-0 gap-2">
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button size="sm" onClick={apply} disabled={!draft?.from}>
              {t("apply")}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
