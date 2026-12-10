"use client";

import type { ComponentType, ReactNode } from "react";
import { useLocale } from "next-intl";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";

import { formatNumber } from "@/lib/format";
import type { Change } from "@/lib/metrics";
import { cn } from "@/lib/utils";

export type StatTone = "primary" | "success" | "warning" | "destructive";

const toneStyles: Record<StatTone, { icon: string; border: string }> = {
  primary: {
    icon: "bg-primary text-primary-foreground",
    border: "border-s-primary",
  },
  success: {
    icon: "bg-success text-success-foreground",
    border: "border-s-success",
  },
  warning: {
    icon: "bg-warning text-warning-foreground",
    border: "border-s-warning",
  },
  destructive: {
    icon: "bg-destructive text-destructive-foreground",
    border: "border-s-destructive",
  },
};

interface StatCardProps {
  label?: string;
  title?: string | number;
  value: ReactNode;
  hint?: ReactNode;
  description?: ReactNode;
  icon: ComponentType<{ className?: string }>;
  tone?: StatTone;
  change?: Change | null;
  higherIsBetter?: boolean;
  isLoading?: boolean;
  dimmed?: boolean;
}

export default function StatCard({
  label,
  title,
  value,
  hint,
  description,
  icon: Icon,
  tone = "primary",
  change,
  higherIsBetter = true,
  isLoading = false,
  dimmed = false,
}: StatCardProps) {
  const locale = useLocale();
  const styles = toneStyles[tone];

  const cardLabel = label ?? title ?? "";
  const cardHint = hint ?? description;

  const changeTone =
    !change || change.trend === "flat"
      ? "neutral"
      : (change.trend === "up") === higherIsBetter
        ? "positive"
        : "negative";

  const TrendIcon =
    change?.trend === "up"
      ? TrendingUp
      : change?.trend === "down"
        ? TrendingDown
        : Minus;

  const changeColor = {
    positive: "text-success",
    negative: "text-destructive",
    neutral: "text-muted-foreground",
  }[changeTone];

  return (
    <div
      className={cn(
        "flex min-w-0 items-start  gap-4 rounded-lg border border-s-4 bg-card px-5 py-5 transition-opacity",
        styles.border,
        dimmed && "opacity-60",
      )}
    >
      <div
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-md",
          styles.icon,
        )}
      >
        <Icon className="size-5" aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1">
        <p className=" text-sm font-medium text-muted-foreground">
          {cardLabel}
        </p>

        {isLoading ? (
          <div className="mt-2 h-7 w-32 animate-pulse rounded-md bg-muted" />
        ) : (
          <p className="mt-3 text-2xl font-bold leading-none tracking-tight tabular-nums">
            {value}
          </p>
        )}

        {(change || cardHint) && (
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            {change && (
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums",
                  changeColor,
                )}
              >
                <TrendIcon
                  className="size-3.5 rtl:-scale-x-100"
                  aria-hidden="true"
                />
                {formatNumber(change.ratio, locale, {
                  style: "percent",
                  signDisplay: "exceptZero",
                  maximumFractionDigits: 1,
                })}
              </span>
            )}

            {cardHint && (
              <span className="min-w-0 text-muted-foreground">{cardHint}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
