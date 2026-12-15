"use client";

import type { ComponentType, ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Minus, ArrowDown, ArrowUp, Wallet } from "lucide-react";

import { formatNumber, formatProfit } from "@/lib/format";
import type { Change } from "@/lib/metrics";
import { cn } from "@/lib/utils";

const tiles = {
  primary: "bg-tile-revenue text-white",
  spend: "bg-tile-spend text-white",
  neutral: "bg-muted text-muted-foreground",
  success: "bg-tile-profit text-white",
  destructive: "bg-tile-loss text-white",
  warning: "bg-tile-warning text-white",
};
export type StatTone = keyof typeof tiles;

const values: Record<StatTone, string> = {
  primary: "text-card-foreground",
  spend: "text-card-foreground",
  neutral: "text-card-foreground",
  success: "text-success",
  destructive: "text-destructive",
  warning: "text-warning",
};

function profitTone(amount: number | undefined) {
  if (!amount) return "neutral";
  return amount > 0 ? "success" : "destructive";
}

export function profitClass(amount: number | undefined) {
  return cn("font-semibold tabular-nums", values[profitTone(amount)]);
}

export function ProfitCard({
  amount,
  ...props
}: Omit<StatCardProps, "icon" | "value" | "tone"> & {
  amount: number | undefined;
}) {
  const locale = useLocale();
  return (
    <StatCard
      {...props}
      icon={Wallet}
      tone={profitTone(amount)}
      value={formatProfit(amount, locale)}
    />
  );
}

export const metricStrip =
  "grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4";
export const headlineGrid =
  "grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.45fr)_repeat(3,minmax(0,1fr))]";

interface StatCardProps {
  label?: string;
  title?: string | number;
  value: ReactNode;
  hint?: ReactNode;
  description?: ReactNode;
  icon: ComponentType<{ className?: string }>;
  tone?: StatTone;
  compact?: boolean;
  lead?: boolean;
  hero?: boolean;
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
  hero = false,
  compact = false,
  lead = false,
  tone = "neutral",
  change,
  higherIsBetter = true,
  isLoading = false,
  dimmed = false,
}: StatCardProps) {
  const cardLabel = label ?? title ?? "";
  const cardHint = hint ?? description;

  return (
    <div
      data-slot="stat-card"
      aria-busy={dimmed || isLoading}
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-lg border p-4",
        dimmed ? "bg-muted" : "bg-card",
        compact && "rounded-none border-0 p-3 gap-1",
        hero && "justify-center gap-5 p-6 sm:p-7",
      )}
    >
      <div className="flex items-center justify-between gap-2 xl:min-h-11">
        <p
          className={cn(
            "font-semibold",
            lead && !compact ? "text-lg" : "text-sm text-muted-foreground",
          )}
        >
          {cardLabel}
        </p>
        <span
          className={cn(
            "grid shrink-0 place-items-center rounded-lg",
            lead ? "size-11" : "size-9",
            compact && "size-8 max-sm:hidden",
            tiles[tone],
          )}
        >
          <Icon className={lead ? "size-6" : "size-5"} aria-hidden="true" />
        </span>
      </div>
      <div className="min-w-0">
        {isLoading ? (
          <div className="mt-2 h-7 w-32 animate-pulse rounded-md bg-muted" />
        ) : (
          <p
            className={cn(
              "font-bold tracking-tight tabular-nums wrap-anywhere",
              hero
                ? "text-5xl 2xl:text-6xl"
                : lead
                  ? "text-4xl"
                  : "text-2xl xl:leading-10",
              compact && "text-xl leading-7 xl:leading-7",
              values[tone],
            )}
          >
            <bdi dir="ltr">{value}</bdi>
          </p>
        )}

        {(change || cardHint) && (
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            {change && (
              <MetricChange change={change} higherIsBetter={higherIsBetter} />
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

export function MetricChange({
  change,
  higherIsBetter = true,
  compact = false,
}: {
  compact?: boolean;
  change: Change;
  higherIsBetter?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("dashboard");
  const desk = useTranslations("salesDesk");
  const changeTone =
    change.trend === "flat"
      ? "neutral"
      : (change.trend === "up") === higherIsBetter
        ? "positive"
        : "negative";

  const TrendIcon =
    change.trend === "up"
      ? ArrowUp
      : change.trend === "down"
        ? ArrowDown
        : Minus;

  const changeColor = {
    positive: "bg-success-muted text-success",
    negative: "bg-destructive-muted text-destructive",
    neutral: "bg-muted text-muted-foreground",
  }[changeTone];

  return (
    <span
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-1 rounded-md px-1.5 py-1 font-semibold tabular-nums",
        compact && "max-sm:gap-0.5 max-sm:px-1 max-sm:text-[11px]",
        changeColor,
      )}
    >
      <TrendIcon className="size-3.5" aria-hidden="true" />
      {!higherIsBetter &&
        change.trend !== "flat" &&
        (compact
          ? desk(change.trend === "up" ? "up" : "down")
          : t(change.trend === "up" ? "increase" : "decrease"))}
      <bdi dir="ltr">
        {formatNumber(change.ratio, locale, {
          style: "percent",
          signDisplay: "exceptZero",
          maximumFractionDigits: 1,
        })}
      </bdi>
    </span>
  );
}
