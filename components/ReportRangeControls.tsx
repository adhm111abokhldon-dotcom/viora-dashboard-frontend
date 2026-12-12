"use client";

import { useLocale, useTranslations } from "next-intl";

import { DateRangePicker } from "@/components/DateRangePicker";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ComparisonMode, ReportRangeState } from "@/hooks/use-report-range";
import { DATE_PRESETS, formatWindow } from "@/lib/date-range";

interface ReportRangeControlsProps {
  range: ReportRangeState;
  showComparison?: boolean;
}

export function ReportRangeControls({
  range,
  showComparison = true,
}: ReportRangeControlsProps) {
  const t = useTranslations("dateRange");
  const locale = useLocale();
  const isAllTime = range.selection === "max";

  const comparisonItems = [
    { value: "previous", label: t("previousPeriod") },
    { value: "custom", label: t("customPeriod") },
  ];

  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Scrolls sideways on phones instead of wrapping into four rows */}
        <div
          role="group"
          aria-label={t("title")}
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
        >
          {DATE_PRESETS.map((preset) => {
            const selected = range.selection === preset;
            return (
              <Button
                key={preset}
                size="sm"
                className="shrink-0"
                variant={selected ? "default" : "outline"}
                aria-pressed={selected}
                onClick={() => range.selectPreset(preset)}
              >
                {t(`ranges.${preset}`)}
              </Button>
            );
          })}
        </div>

        {/* Shows the real dates behind every preset; picking dates switches to custom */}
        <DateRangePicker
          value={range.activeWindow}
          onChange={range.selectCustom}
          active={range.selection === "custom"}
          emptyLabel={t("ranges.custom")}
          className="w-full sm:w-auto"
        />
      </div>

      {showComparison && (
        <div className="mt-4 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium">{t("compareWith")}</p>
            <p className="text-xs text-muted-foreground">
              {isAllTime
                ? t("noComparisonForMax")
                : (formatWindow(range.comparisonWindow, locale) ?? t("pickComparison"))}
            </p>
          </div>

          {!isAllTime && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select
                items={comparisonItems}
                value={range.comparisonMode}
                onValueChange={(value) =>
                  range.setComparisonMode(value as ComparisonMode)
                }
              >
                <SelectTrigger className="w-full sm:w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {comparisonItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {range.comparisonMode === "custom" && (
                <DateRangePicker
                  value={range.comparisonWindow}
                  onChange={range.setCustomComparison}
                  className="w-full sm:w-auto"
                />
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}