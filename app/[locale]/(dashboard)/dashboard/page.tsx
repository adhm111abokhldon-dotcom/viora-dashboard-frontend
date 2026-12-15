"use client";

import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { OverviewControls } from "@/components/dashboard/OverviewControls";
import { Priorities } from "@/components/dashboard/Priorities";
import { Banknote, Megaphone, PackageCheck, Wallet, Scale } from "lucide-react";

import ErrorState from "@/components/ErrorState";

import { OrderStatusBreakdown } from "@/components/dashboard/OrderStatusBreakdown";
import { RecentOrders } from "@/components/dashboard/RecentOrders";
import { SalesChart } from "@/components/dashboard/SalesChart";
import { MetricChange } from "@/components/StatCard";
import { useReportRange } from "@/hooks/use-report-range";
import { getOrders, getSalesByDayReport, getSummaryReport } from "@/lib/api";
import { toDateKey } from "@/lib/date-range";
import { formatCurrency, formatNumber, formatProfit } from "@/lib/format";
import { getChange, toMetric } from "@/lib/metrics";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
  const t = useTranslations("dashboard");
  const te = useTranslations("errors");
  const locale = useLocale();

  const desk = useTranslations("salesDesk");
  const op = useTranslations("operations");

  const range = useReportRange("last-7-days");
  const { apiRange, comparisonApiRange, activeWindow } = range;

  // ---- Queries -------------------------------------------------------------
  // keepPreviousData: changing the range keeps the old numbers (dimmed) on screen
  // instead of swapping the whole page for a skeleton.

  const summaryQuery = useQuery({
    queryKey: ["reports", "summary", apiRange],
    queryFn: apiRange ? () => getSummaryReport(apiRange) : skipToken,
    placeholderData: keepPreviousData,
  });

  // Same key shape as the summary, so a period you already viewed comes from cache.
  // No placeholder here: an old comparison against new numbers would show a wrong %.
  const comparisonQuery = useQuery({
    queryKey: ["reports", "summary", comparisonApiRange],
    queryFn: comparisonApiRange
      ? () => getSummaryReport(comparisonApiRange)
      : skipToken,
  });

  const salesQuery = useQuery({
    queryKey: ["reports", "sales-by-day", apiRange],
    queryFn: apiRange ? () => getSalesByDayReport(apiRange) : skipToken,
    placeholderData: keepPreviousData,
  });

  const ordersQuery = useQuery({
    queryKey: ["orders", "recent", apiRange],
    queryFn: () =>
      getOrders({
        page: 1,
        limit: 5,
        ...(activeWindow && {
          from: toDateKey(activeWindow.from),
          to: toDateKey(activeWindow.to),
        }),
      }),
    placeholderData: keepPreviousData,
  });

  // ---- Derived values ------------------------------------------------------

  const summary = summaryQuery.data?.summary;
  const previous = summaryQuery.isPlaceholderData
    ? undefined
    : comparisonQuery.data?.summary;

  const current = {
    revenue: toMetric(summary?.productRevenue),
    netProfit: toMetric(summary?.netProfitAfterAdvertising),
    delivered: toMetric(summary?.deliveredOrders),
    adSpend: toMetric(summary?.advertisingSpend),
  };

  const change = {
    revenue: getChange(current.revenue, toMetric(previous?.productRevenue)),
    netProfit: getChange(
      current.netProfit,
      toMetric(previous?.netProfitAfterAdvertising),
    ),
    delivered: getChange(
      current.delivered,
      toMetric(previous?.deliveredOrders),
    ),
    adSpend: getChange(current.adSpend, toMetric(previous?.advertisingSpend)),
  };

  const comparisonNote = !comparisonApiRange
    ? t("noComparison")
    : comparisonQuery.isError
      ? t("comparisonFailed")
      : comparisonQuery.isPending
        ? t("comparisonLoading")
        : range.comparisonMode === "custom"
          ? t("comparedCustom")
          : t("comparedPrevious");

  const money = (value: number | undefined) =>
    value === undefined ? "—" : formatCurrency(value, locale);

  const isLoading = summaryQuery.isPending;
  const isStale = summaryQuery.isPlaceholderData;

  const statusCounts = {
    pending: toMetric(summaryQuery.data?.pending),
    delivered: toMetric(summaryQuery.data?.delivered),
    cancelled: toMetric(summaryQuery.data?.cancelled),
  };

  const profit = current.netProfit;
  const loss = profit !== undefined && profit < 0;
  const positive = profit !== undefined && profit > 0;
  const ProfitIcon = profit === 0 ? Scale : Wallet;
  const metrics = [
    {
      label: t("revenue"),
      value: money(current.revenue),
      icon: Banknote,
      tile: "bg-tile-revenue",
      change: change.revenue,
    },
    {
      label: t("adSpend"),
      value: money(current.adSpend),
      icon: Megaphone,
      tile: "bg-tile-spend",
      change: change.adSpend,
      cost: true,
    },
    {
      label: desk("delivered"),
      value:
        current.delivered === undefined
          ? "—"
          : formatNumber(current.delivered, locale),
      icon: PackageCheck,
      tile: "bg-tile-revenue",
      change: change.delivered,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-400 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t("title")}
        </h1>
        <OverviewControls range={range} />
      </div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,2.2fr)_minmax(18rem,1fr)] lg:gap-4">
        <section
          className="contents lg:row-span-2 lg:flex lg:min-w-0 lg:flex-col lg:rounded-lg lg:border lg:bg-card"
          aria-busy={summaryQuery.isFetching}
        >
          <div
            className={cn(
              "order-1 p-4 max-lg:rounded-lg max-lg:border max-lg:bg-card lg:p-6",
              isStale && "bg-muted",
            )}
          >
            {summaryQuery.isError ? (
              <ErrorState
                description={te("fetchDashboard")}
                onRetry={() => void summaryQuery.refetch()}
              />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-lg text-white",
                      positive
                        ? "bg-tile-profit"
                        : loss
                          ? "bg-tile-loss"
                          : "bg-tile-spend",
                    )}
                  >
                    <ProfitIcon className="size-6" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold">
                      {loss
                        ? op("loss")
                        : profit === 0
                          ? op("zero")
                          : t("netProfit")}
                    </h2>
                    <bdi
                      dir="ltr"
                      data-slot="net-profit"
                      className={cn(
                        "block text-4xl font-bold tracking-tight tabular-nums wrap-anywhere sm:text-5xl",
                        positive
                          ? "text-profit-gain"
                          : loss
                            ? "text-profit-loss"
                            : "text-foreground",
                      )}
                    >
                      {isLoading ? "…" : formatProfit(profit, locale)}
                    </bdi>
                  </div>
                </div>
                {!isLoading && (
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:flex-col sm:items-end">
                    {change.netProfit && (
                      <MetricChange change={change.netProfit} />
                    )}
                    <span className="text-muted-foreground">
                      {!change.netProfit && previous
                        ? desk("noBaseline")
                        : comparisonNote}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="order-3 min-w-0 flex-1 overflow-hidden max-lg:rounded-lg max-lg:border max-lg:bg-card">
            <SalesChart
              data={salesQuery.data}
              isPending={salesQuery.isPending}
              isError={salesQuery.isError}
              dimmed={salesQuery.isPlaceholderData}
              onRetry={() => void salesQuery.refetch()}
            />
            {!summaryQuery.isError && (
              <div
                className={cn(
                  "grid grid-cols-3 divide-x border-t",
                  isStale && "bg-muted",
                )}
              >
                {metrics.map(
                  ({ label, value, icon: Icon, tile, change: delta, cost }) => (
                    <div
                      key={label}
                      className="flex min-w-0 flex-col gap-1 p-2.5 sm:p-4"
                    >
                      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground sm:text-sm">
                        <span
                          className={cn(
                            "grid size-7 shrink-0 place-items-center rounded-lg text-white max-sm:hidden",
                            tile,
                          )}
                        >
                          <Icon className="size-4" aria-hidden />
                        </span>
                        {label}
                      </div>
                      <bdi
                        dir="ltr"
                        className="max-w-full self-start text-base font-bold tabular-nums wrap-anywhere sm:text-xl"
                      >
                        {isLoading ? "…" : value}
                      </bdi>
                      {delta && (
                        <div className="text-xs">
                          <MetricChange
                            change={delta}
                            higherIsBetter={!cost}
                            compact
                          />
                        </div>
                      )}
                    </div>
                  ),
                )}
              </div>
            )}
          </div>
        </section>
        <Priorities
          periodDue={
            activeWindow && !isStale
              ? toMetric(summary?.grossUnreceivedAmount)
              : undefined
          }
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2.2fr)_minmax(18rem,1fr)]">
        <RecentOrders query={ordersQuery} />
        {!summaryQuery.isError && (
          <OrderStatusBreakdown
            counts={statusCounts}
            isLoading={isLoading}
            dimmed={isStale}
          />
        )}
      </div>
    </div>
  );
}
