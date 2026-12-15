"use client";
import { useTranslations } from "next-intl";
import { DateRangePicker } from "@/components/DateRangePicker";
import type { ReportRangeState } from "@/hooks/use-report-range";

export function PeriodControl({ range }: { range: ReportRangeState }) {
  const t = useTranslations("dateRange");
  return (
    <DateRangePicker
      value={range.activeWindow}
      onChange={range.selectCustom}
      onPreset={range.selectPreset}
      onClear={() => range.selectPreset("max")}
      emptyLabel={t("ranges.max")}
      className="h-9 min-w-0 shrink"
    />
  );
}
