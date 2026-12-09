"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, DollarSign, ShoppingBag, TrendingUp } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import ReportDataTable from "@/components/ReportDataTable";
import StatCard from "@/components/StatCard";
import {
  getAd,
  getAdvertisingPerformance,
  type DateRange,
  type JsonValue,
  type ReportRange,
} from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";

const RANGE_OPTIONS: ReportRange[] = [
  "today",
  "yesterday",
  "last-7-days",
  "last-30-days",
  "this-month",
  "last-month",
  "max",
  "custom",
];

function isRecord(
  value: JsonValue | undefined,
): value is Record<string, JsonValue> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function summaryRows(value: JsonValue | undefined): JsonValue | undefined {
  if (!isRecord(value) || !isRecord(value.summary)) {
    return undefined;
  }
  return Object.entries(value.summary).map(([metric, amount]) => ({
    metric,
    amount,
  }));
}

function formatMetric(value: number | string | null | undefined, locale: string) {
  if (value === undefined || value === null || value === "") {
    return "—";
  }
  const numeric = Number(value);
  return Number.isFinite(numeric)
    ? new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(numeric)
    : String(value);
}

function formatMoney(value: number | string | null | undefined, locale: "en" | "ar") {
  if (value === undefined || value === null || value === "") {
    return "—";
  }
  const numeric = Number(value);
  return Number.isFinite(numeric) ? formatCurrency(numeric, locale) : "—";
}

export default function AdPerformancePage() {
  const { id: idParam } = useParams<{ id: string }>();
  const id = Number(idParam);
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale();
  const appLocale = locale as "en" | "ar";
  const [range, setRange] = useState<ReportRange>("last-7-days");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const enabled = range !== "custom" || Boolean(from && to);
  const dateRange: DateRange = {
    range,
    ...(range === "custom" && from && to ? { from, to } : {}),
  };

  const adQuery = useQuery({
    queryKey: ["ad", id],
    queryFn: () => getAd(id),
    enabled: Number.isInteger(id) && id > 0,
  });
  const performanceQuery = useQuery({
    queryKey: ["advertisingPerformance", id, dateRange],
    queryFn: () => getAdvertisingPerformance(id, dateRange),
    enabled: Number.isInteger(id) && id > 0 && enabled,
  });

  if (!Number.isInteger(id) || id < 1) {
    return <ErrorState description={ti("invalidAdId")} />;
  }
  if (adQuery.isPending) {
    return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  }
  if (adQuery.isError) {
    return (
      <ErrorState
        description={te("fetchAdvertising")}
        onRetry={() => void adQuery.refetch()}
      />
    );
  }

  return (
    <div className="mx-auto w-full max-w-400 space-y-7">
      <PageHeader
        title={ti("adDetailsTitle", { id })}
        description={adQuery.data.externalAdId ?? ""}
        actions={
          <Button variant="outline" render={<Link href="/advertising" />}>
            {ti("backToAdvertising")}
          </Button>
        }
      />
      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">{ti("adRecord")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard label={ti("totalSpend")} value={formatMoney(adQuery.data.totalSpend, appLocale)} icon={TrendingUp} />
          <StatCard label={ti("windsorSpend")} value={formatMoney(adQuery.data.windsorAdvertisingSpend, appLocale)} icon={DollarSign} />
          <StatCard label={ti("spendCoverage")} value={formatMetric(adQuery.data.advertisingSpendCoverage, locale)} icon={BarChart3} />
          <StatCard label={ti("deliveredOrders")} value={adQuery.data.deliveredOrdersCount == null ? "—" : formatNumber(adQuery.data.deliveredOrdersCount, appLocale)} icon={ShoppingBag} />
          <StatCard label={ti("ordersProfit")} value={formatMoney(adQuery.data.ordersProfit, appLocale)} icon={TrendingUp} />
          <StatCard label={ti("netProfit")} value={formatMoney(adQuery.data.netProfit, appLocale)} icon={TrendingUp} />
        </CardContent>
      </Card>
      <Card className="shadow-none">
        <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base font-semibold">{ti("performanceTitle")}</CardTitle>
          <label className="space-y-1.5 text-sm font-medium">
            <span>{ti("dateRange")}</span>
            <select
              className="h-9 min-w-44 rounded-md border border-input bg-background px-3"
              value={range}
              onChange={(event) => setRange(event.target.value as ReportRange)}
            >
              {RANGE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {ti(`ranges.${option}`)}
                </option>
              ))}
            </select>
          </label>
        </CardHeader>
        {range === "custom" && (
          <CardContent className="grid gap-3 border-b pt-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("from")}</span>
              <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("to")}</span>
              <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
          </CardContent>
        )}
        <CardContent>
          {!enabled ? (
            <p className="text-sm text-muted-foreground">{ti("chooseCustomDates")}</p>
          ) : performanceQuery.isPending ? (
            <div className="h-40 animate-pulse rounded-md bg-muted" />
          ) : performanceQuery.isError ? (
            <p role="alert" className="text-sm text-destructive">{te("fetchInsights")}</p>
          ) : (
            <div className="space-y-5">
              <Card className="shadow-none">
                <CardHeader className="border-b">
                  <CardTitle className="text-base font-semibold">{ti("performanceSummary")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ReportDataTable
                    value={summaryRows(performanceQuery.data)}
                    emptyMessage={ti("notAvailable")}
                    invalidMessage={te("fetchInsights")}
                    locale={appLocale}
                  />
                </CardContent>
              </Card>
              <div className="grid gap-5 lg:grid-cols-2">
                {([
                  ["dailyPerformance", "dailyPerformance"],
                  ["productPerformance", "productPerformance"],
                  ["linkedOrders", "linkedOrders"],
                ] as const).map(([titleKey, dataKey]) => (
                  <Card key={dataKey} className="shadow-none">
                    <CardHeader className="border-b">
                      <CardTitle className="text-base font-semibold">
                        {ti(titleKey)}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ReportDataTable
                        value={isRecord(performanceQuery.data) ? performanceQuery.data[dataKey] : undefined}
                        emptyMessage={ti("notAvailable")}
                        invalidMessage={te("fetchInsights")}
                        locale={appLocale}
                      />
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
