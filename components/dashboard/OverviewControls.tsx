"use client";

import { useLocale, useTranslations } from "next-intl";
import { ArrowLeftRight, Check } from "lucide-react";
import { PeriodControl } from "@/components/PeriodControl";
import { DateRangePicker } from "@/components/DateRangePicker";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverTitle,
} from "@/components/ui/popover";
import type { ReportRangeState } from "@/hooks/use-report-range";
import { formatWindow } from "@/lib/date-range";

export function OverviewControls({ range }: { range: ReportRangeState }) {
  const t = useTranslations("dateRange");
  const desk = useTranslations("salesDesk");
  const locale = useLocale();
  const custom = range.comparisonMode === "custom";
  return (
    <div className="flex min-w-0 items-center gap-2">
      <PeriodControl range={range} />
      <Popover>
        <PopoverTrigger
          render={
            <Button
              variant={custom && range.activeWindow ? "secondary" : "outline"}
              className="h-9"
              aria-label={desk("compare")}
            >
              <ArrowLeftRight />
              <span className="hidden sm:inline">{desk("compare")}</span>
            </Button>
          }
        />
        <PopoverContent align="end" className="gap-2 p-3">
          <PopoverTitle>{t("compareWith")}</PopoverTitle>
          {!range.activeWindow ? (
            <p>{t("noComparisonForMax")}</p>
          ) : (
            <>
              <Button
                variant={!custom ? "secondary" : "ghost"}
                aria-pressed={!custom}
                className="justify-start"
                onClick={() => range.setComparisonMode("previous")}
              >
                {!custom && <Check />}
                {t("previousPeriod")}
              </Button>
              {!custom && (
                <p className="text-xs text-muted-foreground">
                  {formatWindow(range.comparisonWindow, locale)}
                </p>
              )}
              <Button
                variant={custom ? "secondary" : "ghost"}
                aria-pressed={custom}
                className="justify-start"
                onClick={() => range.setComparisonMode("custom")}
              >
                {custom && <Check />}
                {t("customPeriod")}
              </Button>
              {custom && (
                <DateRangePicker
                  value={range.comparisonWindow}
                  onChange={range.setCustomComparison}
                />
              )}
            </>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
