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

import { beirutToday, DATE_PRESETS, getPresetWindow, formatWindow, type DateWindow, type PresetRange } from "@/lib/date-range";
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
  onClear?: () => void;
  onPreset?: (preset: PresetRange) => void;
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
  onClear,
  onPreset,
  className,
}: DateRangePickerProps) {
  const t = useTranslations("dateRange");
  const ui = useTranslations("catalogUI");
  const locale = useLocale();
  const isWide = useMediaQuery("(min-width: 640px)");

  const today = beirutToday();
  const ti = useTranslations("integration");
  const [reversed, setReversed] = useState(false);
  const [open, setOpen] = useState(false);
  const [preset, setPreset] = useState<PresetRange>();
  const [draft, setDraft] = useState<DayPickerRange | undefined>();

  function handleOpenChange(next: boolean) {
    if (next) {
      setReversed(false);
      setPreset(undefined);
      setDraft(value ?? undefined);
    }
    setOpen(next);
  }

  function apply() {
    if (reversed || !draft?.from || (draft.to && draft.to < draft.from)) return;
    if (preset && onPreset) onPreset(preset);
    else onChange({ from: draft.from, to: draft.to ?? draft.from });
    setOpen(false);
  }

  // With two months, end on the selected month so the past is visible, not next month.
  const anchor = draft?.to ?? value?.to ?? today;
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
            aria-label={t("ranges.custom") + " · " + label}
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
        className="max-h-[85vh] w-auto max-w-[calc(100vw-2rem)] overflow-y-auto p-0"
      >
        {onClear && (
          <div className="flex max-w-80 flex-wrap gap-1 border-b p-2 sm:max-w-xl">
            {DATE_PRESETS.filter((preset) => preset !== "max").map((preset) => (
              <Button key={preset} variant="ghost" size="sm" onClick={() => {
                setPreset(preset);
                setDraft(getPresetWindow(preset) ?? undefined);
                setReversed(false);
              }}>{t(`ranges.${preset}`)}</Button>
            ))}
          </div>
        )}
        <Calendar
          classNames={onClear ? { months: "relative flex gap-4", month_caption: "text-center" } : undefined}
          mode="range"
          numberOfMonths={isWide ? 2 : 1}
          selected={draft}
          today={today}
          onSelect={(_, day) => {
            setPreset(undefined);
            if (!draft?.from || draft.to) {
              setDraft({ from: day });
              setReversed(false);
            } else if (day < draft.from) {
              setReversed(true);
            } else {
              setDraft({ from: draft.from, to: day });
              setReversed(false);
            }
          }}
          defaultMonth={defaultMonth}
          disabled={allowFuture ? undefined : { after: today }}
          locale={locale === "ar" ? arSA : enUS}
          dir={locale === "ar" ? "rtl" : "ltr"}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t p-3">
          <p className="min-w-0 truncate text-xs text-muted-foreground">
            {reversed ? <span role="alert" className="text-destructive">{ti("invalidDateRange")}</span> : draftLabel ?? t("pickHint")}
          </p>

          <div className="flex shrink-0 gap-2">
            {onClear && (
              <Button size="sm" variant="ghost" onClick={() => { onClear(); setOpen(false); }}>
                {onPreset ? t("ranges.max") : ui("clear")}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button size="sm" onClick={apply} disabled={reversed || !draft?.from}>
              {t("apply")}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
