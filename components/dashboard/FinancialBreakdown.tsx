"use client";

import { type Locale, useLocale, useTranslations } from "next-intl";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { getSummaryReport } from "@/lib/api";
import { profitClass } from "@/components/StatCard";
import { formatCurrency, formatProfit } from "@/lib/format";
import { toMetric } from "@/lib/metrics";
import { cn } from "@/lib/utils";

type Summary = NonNullable<Awaited<ReturnType<typeof getSummaryReport>>["summary"]>;

type RowKind = "add" | "subtract" | "detail" | "total";

interface RowProps {
  label: string;
  value: number | undefined;
  kind?: RowKind;
  /** Color the total green/red by its sign. */
  signed?: boolean;
  isLoading: boolean;
  locale: Locale;
}

function Row({ label, value, kind = "add", signed = false, isLoading, locale }: RowProps) {
  const isTotal = kind === "total";

  // Let Intl place the minus sign so it renders correctly in RTL. Avoid "-0".
  const amount = kind === "subtract" && value ? -value : value;
  const display = amount === undefined ? "—" : formatCurrency(amount, locale);

  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4 text-sm",
        isTotal && "border-t pt-3 font-semibold",
        kind === "detail" && "ps-4 text-xs text-muted-foreground",
      )}
    >
      <dt className={cn(!isTotal && kind !== "detail" && "text-muted-foreground")}>
        {label}
      </dt>
      <dd
        className={cn(
          "tabular-nums",
          signed && profitClass(value),
        )}
      >
        {isLoading ? (
          <span className="inline-block h-4 w-20 animate-pulse rounded bg-muted align-middle" />
        ) : (
          <bdi dir="ltr">{signed ? formatProfit(value, locale) : display}</bdi>
        )}
      </dd>
    </div>
  );
}

interface FinancialBreakdownProps {
  summary: Summary | undefined;
  isLoading: boolean;
  dimmed?: boolean;
}

/** Reads top to bottom as one calculation: revenue → profit before ads → net profit. */
export function FinancialBreakdown({ summary, isLoading, dimmed = false }: FinancialBreakdownProps) {
  const t = useTranslations("dashboard");
  const ti = useTranslations("integration");
  const locale = useLocale();

  const metric = (key: keyof Summary) => toMetric(summary?.[key]);
  const row = { isLoading, locale };

  return (
    <Card className={cn("transition-colors", dimmed && "bg-muted")}>
      <CardHeader className="border-b">
        <CardTitle className="text-lg font-semibold">
          {ti("financialPerformance")}
        </CardTitle>
        <CardDescription>{t("financialDescription")}</CardDescription>
      </CardHeader>

      <CardContent className="grid gap-x-10 gap-y-4 md:grid-cols-2">
        <dl className="space-y-2">
          <Row {...row} label={ti("productRevenue")} value={metric("productRevenue")} />
          <Row {...row} label={t("deliveryCharged")} value={metric("deliveryCharged")} />
          <Row {...row} kind="subtract" label={ti("productCost")} value={metric("productCost")} />
          <Row {...row} kind="subtract" label={ti("actualDeliveryCost")} value={metric("actualDeliveryCost")} />
          <Row {...row} kind="total" signed label={ti("profitBeforeAdvertising")} value={metric("profitBeforeAdvertising")} />
        </dl>

        <dl className="space-y-2">
          <Row {...row} signed label={ti("profitBeforeAdvertising")} value={metric("profitBeforeAdvertising")} />
          <Row {...row} kind="subtract" label={ti("advertisingSpend")} value={metric("advertisingSpend")} />
          <Row {...row} kind="detail" label={ti("allocatedAdvertisingSpend")} value={metric("allocatedAdvertisingSpend")} />
          <Row {...row} kind="detail" label={ti("unallocatedAdvertisingSpend")} value={metric("unallocatedAdvertisingSpend")} />
          <Row {...row} kind="total" signed label={ti("netProfitAfterAdvertising")} value={metric("netProfitAfterAdvertising")} />
        </dl>
      </CardContent>
    </Card>
  );
}