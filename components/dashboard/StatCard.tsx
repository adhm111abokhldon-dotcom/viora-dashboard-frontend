"use client";

import type { ComponentType } from "react";
import { useLocale } from "next-intl";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import type { Change } from "@/lib/metrics";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string;
  icon: ComponentType<{ className?: string }>;
  description: string;
  change?: Change | null;
  /** false for costs: spending going up is bad news. */
  higherIsBetter?: boolean;
  isLoading?: boolean;
  /** Showing the previous range's numbers while the new ones load. */
  dimmed?: boolean;
}

const TONE_TEXT = {
  positive: "text-success",
  negative: "text-destructive",
  neutral: "text-muted-foreground",
} as const;

export function StatCard({
  title,
  value,
  icon: Icon,
  description,
  change,
  higherIsBetter = true,
  isLoading = false,
  dimmed = false,
}: StatCardProps) {
  const locale = useLocale();

  const tone =
    !change || change.trend === "flat"
      ? "neutral"
      : (change.trend === "up") === higherIsBetter
        ? "positive"
        : "negative";

  const TrendIcon =
    change?.trend === "up" ? TrendingUp : change?.trend === "down" ? TrendingDown : Minus;

  return (
    <Card className={cn("shadow-none transition-opacity", dimmed && "opacity-60")}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </div>

        {isLoading ? (
          <div className="mt-3 h-8 w-32 animate-pulse rounded-md bg-muted" />
        ) : (
          <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
            {value}
          </p>
        )}

        <div className="mt-3 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {change && (
            <span
              className={cn(
                "inline-flex items-center gap-1 font-semibold tabular-nums",
                TONE_TEXT[tone],
              )}
            >
              <TrendIcon className="size-3.5 rtl:-scale-x-100" aria-hidden />
              {formatNumber(change.ratio, locale, {
                style: "percent",
                signDisplay: "exceptZero",
                maximumFractionDigits: 1,
              })}
            </span>
          )}
          <span className="text-muted-foreground">{description}</span>
        </div>
      </CardContent>
    </Card>
  );
}