"use client";

import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { motion } from "motion/react";
import {
  Banknote,
  Megaphone,
  PackageCheck,
  Wallet,
  ArrowUpRight,
} from "lucide-react";

import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";

import { Link } from "@/i18n/navigation";
import { OrderStatusBreakdown } from "@/components/dashboard/OrderStatusBreakdown";
import { RecentOrders } from "@/components/dashboard/RecentOrders";
import { SalesChart } from "@/components/dashboard/SalesChart";
import StatCard, { ProfitCard } from "@/components/StatCard";
import { useReportRange } from "@/hooks/use-report-range";
import { getOrders, getSalesByDayReport, getSummaryReport } from "@/lib/api";
import { formatWindow, toDateKey } from "@/lib/date-range";
import { formatCurrency } from "@/lib/format";
import { getChange, toMetric } from "@/lib/metrics";
import { cn } from "@/lib/utils";
import { ReportRangeControls } from "@/components/ReportRangeControls";

export default function DashboardPage() {
  const t = useTranslations("dashboard");
  const te = useTranslations("errors");
  const locale = useLocale();

  const statusLabel = useTranslations("status");
  const op = useTranslations("operations");
  const ui = useTranslations("catalogUI");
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
    due: toMetric(summary?.grossUnreceivedAmount),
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

  // ---- Render --------------------------------------------------------------

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="mx-auto w-full max-w-400 space-y-4"
    >
      <PageHeader
        compact
        title={t("title")}
        actions={
          <span className="text-sm font-semibold text-muted-foreground">
            {formatWindow(activeWindow, locale) ?? ui("allTime")}
          </span>
        }
      />

      {/* Controls stay mounted through loading and errors */}
      <ReportRangeControls range={range} />

      {summaryQuery.isError ? (
        <ErrorState
          description={te("fetchDashboard")}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : (
        <section
          className="grid gap-3 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.4fr)]"
          aria-busy={summaryQuery.isFetching}
        >
          <ProfitCard
            hero
            lead
            title={
              current.netProfit === 0
                ? op("zero")
                : current.netProfit !== undefined && current.netProfit < 0
                  ? op("loss")
                  : t("netProfit")
            }
            amount={current.netProfit}
            change={change.netProfit}
            description={comparisonNote}
            isLoading={isLoading}
            dimmed={isStale}
          />
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border [&>div]:rounded-none [&>div]:border-0">
            <StatCard
              title={t("revenue")}
              value={money(current.revenue)}
              change={change.revenue}
              icon={Banknote}
              tone="primary"
              isLoading={isLoading}
              dimmed={isStale}
            />
            <StatCard
              title={t("adSpend")}
              value={money(current.adSpend)}
              change={change.adSpend}
              higherIsBetter={false}
              icon={Megaphone}
              tone="spend"
              isLoading={isLoading}
              dimmed={isStale}
            />
            <StatCard
              title={statusLabel("delivered")}
              value={
                current.delivered?.toLocaleString(locale, {
                  numberingSystem: "latn",
                }) ?? "—"
              }
              change={change.delivered}
              icon={PackageCheck}
              tone="spend"
              isLoading={isLoading}
              dimmed={isStale}
            />
            <StatCard
              title={op("due")}
              value={money(current.due)}
              icon={Wallet}
              tone="primary"
              isLoading={isLoading}
              dimmed={isStale}
            />
          </div>
        </section>
      )}

      <SalesChart
        data={salesQuery.data}
        isPending={salesQuery.isPending}
        isError={salesQuery.isError}
        dimmed={salesQuery.isPlaceholderData}
        onRetry={() => void salesQuery.refetch()}
      />

      <section className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4">
        <h2 className="me-auto font-bold">{op("priority")}</h2>
        {(
          [
            ["/orders?view=pending", statusLabel("pending")],
            ["/orders?view=due", op("collect")],
            ["/inventory", op("stock")],
          ] as const
        ).map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-accent focus-visible:ring-2"
          >
            {label}
            <ArrowUpRight className="size-4 rtl:-scale-x-100" />
          </Link>
        ))}
      </section>
      <div
        className={cn(
          "grid gap-4",
          !summaryQuery.isError &&
            "lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]",
        )}
      >
        {!summaryQuery.isError && (
          <OrderStatusBreakdown
            counts={statusCounts}
            isLoading={isLoading}
            dimmed={isStale}
          />
        )}
        <RecentOrders query={ordersQuery} />
      </div>
    </motion.div>
  );
}
