"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { motion } from "motion/react";
import {
  BarChart3,
  DollarSign,
  Package,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";

import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import ReportDataTable from "@/components/ReportDataTable";
import ReportsLoading from "@/components/ReportsLoading";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Link } from "@/i18n/navigation";
import {
  getDeliveryReport,
  getProductPerformanceReport,
  getSalesByDayReport,
  getSummaryReport,
  getTopProductsReport,
  type DateRange,
  type ReportMetric,
  type ReportRange,
} from "@/lib/api";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { containerVariants, itemVariants } from "@/lib/motion";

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

type SummaryTone = "primary" | "success" | "warning" | "destructive";

const summaryStyles: Record<SummaryTone, { icon: string; border: string }> = {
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

function SummaryCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "primary",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: typeof DollarSign;
  tone?: SummaryTone;
}) {
  const styles = summaryStyles[tone];

  return (
    <div className={`flex min-w-0 items-start gap-4 rounded-lg border border-s-4 bg-card px-5 py-5 ${styles.border}`}>
      <div className={`flex size-11 shrink-0 items-center justify-center rounded-md ${styles.icon}`}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-bold leading-none tabular-nums">{value}</p>
        {hint && <p className="mt-2 truncate text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}

type TileTone = "success" | "warning" | "destructive" | "primary";

const tileToneClass: Record<TileTone, string> = {
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  primary: "text-foreground",
};

function MetricTile({
  label,
  value,
  hint,
  tone = "primary",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: TileTone;
}) {
  return (
    <div className="min-w-0 rounded-lg border bg-card p-4">
      <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
      <p className={`mt-1.5 truncate text-lg font-semibold tabular-nums ${tileToneClass[tone]}`}>
        {value}
      </p>
      {hint && <p className="mt-1 truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function metricNumber(value: ReportMetric | undefined): number | undefined {
  if (value === undefined || value === "") {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function metricText(value: ReportMetric | undefined, locale: "en" | "ar") {
  const parsed = metricNumber(value);
  return parsed === undefined ? "—" : formatCurrency(parsed, locale);
}

export default function ReportsPage() {
  const t = useTranslations("reports");
  const ti = useTranslations("integration");
  const tStatus = useTranslations("status");
  const te = useTranslations("errors");
  const locale = useLocale() as "en" | "ar";
  const [range, setRange] = useState<ReportRange>("last-7-days");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const enabled = range !== "custom" || Boolean(from && to);
  const dateRange: DateRange = {
    range,
    ...(range === "custom" && from && to ? { from, to } : {}),
  };

  const summaryQuery = useQuery({
    queryKey: ["reports", "summary", dateRange],
    queryFn: () => getSummaryReport(dateRange),
    enabled,
  });
  const deliveryQuery = useQuery({
    queryKey: ["reports", "delivery", dateRange],
    queryFn: () => getDeliveryReport(dateRange),
    enabled,
  });
  const topProductsQuery = useQuery({
    queryKey: ["reports", "top-products", dateRange],
    queryFn: () => getTopProductsReport({ ...dateRange, limit: 10 }),
    enabled,
  });
  const productPerformanceQuery = useQuery({
    queryKey: ["reports", "product-performance", dateRange],
    queryFn: () => getProductPerformanceReport({ ...dateRange, limit: 10 }),
    enabled,
  });
  const salesQuery = useQuery({
    queryKey: ["reports", "sales-by-day", dateRange],
    queryFn: () => getSalesByDayReport(dateRange),
    enabled,
  });

  if (summaryQuery.isPending && enabled) {
    return <ReportsLoading />;
  }
  if (summaryQuery.isError || (enabled && !summaryQuery.data)) {
    return (
      <div className="mx-auto w-full max-w-400 space-y-6">
        <PageHeader title={t("title")} description={t("description")} />
        <ErrorState
          description={te("reports")}
          onRetry={() => void summaryQuery.refetch()}
        />
      </div>
    );
  }

  const report = summaryQuery.data;
  const summary = report?.summary;
  const netProfit = metricNumber(summary?.netProfitAfterAdvertising);
  const totalOrders = summary?.totalOrders ?? 0;
  const statusData = [
    { key: "delivered", label: tStatus("delivered"), value: report?.delivered ?? 0, color: "var(--success)" },
    { key: "pending", label: tStatus("pending"), value: report?.pending ?? 0, color: "var(--warning)" },
    { key: "cancelled", label: tStatus("cancelled"), value: report?.cancelled ?? 0, color: "var(--destructive)" },
  ];
  const statusChartConfig = {
    delivered: { label: tStatus("delivered"), color: "var(--success)" },
    pending: { label: tStatus("pending"), color: "var(--warning)" },
    cancelled: { label: tStatus("cancelled"), color: "var(--destructive)" },
  } satisfies ChartConfig;
  const salesChartConfig = {
    sales: { label: t("chartSales"), color: "var(--chart-1)" },
    profit: { label: t("chartProfit"), color: "var(--chart-2)" },
  } satisfies ChartConfig;
  const salesChartData = salesQuery.data?.map((row) => ({
    date: row.date,
    sales: metricNumber(row.sales) ?? null,
    profit: metricNumber(row.netProfitAfterAdvertising) ?? null,
  }));
  const deliveryRate = deliveryQuery.data
    ? metricNumber(deliveryQuery.data.deliveryRate)
    : undefined;

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="mx-auto w-full max-w-400 space-y-7 overflow-x-hidden"
    >
      <motion.div variants={itemVariants}>
        <PageHeader
          title={t("title")}
          description={t("description")}
          actions={
            <label className="space-y-1.5 text-sm font-medium">
              <span className="sr-only">{ti("dateRange")}</span>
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
          }
        />
      </motion.div>

      {range === "custom" && (
        <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-2 text-sm font-medium">
            <span>{ti("from")}</span>
            <input
              type="date"
              className="h-9 w-full rounded-md border border-input bg-background px-3"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>{ti("to")}</span>
            <input
              type="date"
              className="h-9 w-full rounded-md border border-input bg-background px-3"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
        </motion.div>
      )}

      {!enabled ? (
        <p role="status" className="text-sm text-muted-foreground">
          {ti("chooseCustomDates")}
        </p>
      ) : (
        <>
          <motion.div variants={itemVariants} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              label={t("productSales")}
              value={metricText(summary?.productRevenue, locale)}
              hint={t("productSales")}
              icon={DollarSign}
            />
            <SummaryCard
              label={ti("netProfit")}
              value={metricText(summary?.netProfitAfterAdvertising, locale)}
              hint={t("netProfitAfterAds")}
              icon={TrendingUp}
              tone={netProfit !== undefined && netProfit < 0 ? "destructive" : "success"}
            />
            <SummaryCard
              label={t("totalOrders")}
              value={formatNumber(totalOrders, locale)}
              hint={`${formatNumber(summary?.deliveredOrders ?? 0, locale)} ${tStatus("delivered").toLowerCase()}`}
              icon={ShoppingBag}
            />
            <SummaryCard
              label={ti("productCount")}
              value={formatNumber(report?.productCount ?? 0, locale)}
              hint={ti("businessSummary")}
              icon={Package}
            />
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="shadow-none">
              <CardHeader className="gap-1 border-b">
                <CardTitle className="text-base font-semibold">{t("moneyFlowTitle")}</CardTitle>
                <CardDescription>{t("moneyFlowDescription")}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6 pt-5 sm:grid-cols-2">
                <div className="space-y-3">
                  {[
                    [t("productSales"), summary?.productRevenue, "plus"],
                    [ti("productCost"), summary?.productCost, "minus"],
                    [ti("deliveryCost"), summary?.actualDeliveryCost, "minus"],
                    [ti("profitBeforeAdvertising"), summary?.profitBeforeAdvertising, "total"],
                  ].map(([label, value, kind]) => (
                    <div
                      key={label as string}
                      className={`flex items-baseline justify-between gap-4 ${kind === "total" ? "border-t pt-3" : ""}`}
                    >
                      <span className={kind === "total" ? "text-sm font-semibold" : "text-sm text-muted-foreground"}>
                        {label}
                      </span>
                      <span className={`text-sm tabular-nums ${kind === "total" ? "font-semibold text-success" : ""}`}>
                        {kind === "minus" ? "−" : ""}
                        {metricText(value as ReportMetric | undefined, locale)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="space-y-3">
                  {[
                    [t("deliveryCollected"), summary?.deliveryCharged],
                    [t("advertisingSpend"), summary?.advertisingSpend],
                    [ti("allocatedAdvertisingSpend"), summary?.allocatedAdvertisingSpend],
                    [ti("unallocatedAdvertisingSpend"), summary?.unallocatedAdvertisingSpend],
                  ].map(([label, value]) => (
                    <div key={label as string} className="flex items-baseline justify-between gap-4">
                      <span className="text-sm text-muted-foreground">{label}</span>
                      <span className="text-sm tabular-nums">
                        {metricText(value as ReportMetric | undefined, locale)}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-baseline justify-between gap-4 border-t pt-3">
                    <span className="text-sm font-semibold">{t("netProfitAfterAds")}</span>
                    <span className={`text-base font-semibold tabular-nums ${netProfit !== undefined && netProfit < 0 ? "text-destructive" : "text-success"}`}>
                      {metricText(summary?.netProfitAfterAdvertising, locale)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="shadow-none">
              <CardHeader className="gap-1 border-b">
                <CardTitle className="text-base font-semibold">{t("salesProfit")}</CardTitle>
                <CardDescription>{ti("reportSalesDescription")}</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                {salesQuery.isPending ? (
                  <div className="h-80 animate-pulse rounded-md bg-muted" />
                ) : salesQuery.isError ? (
                  <p role="alert" className="text-sm text-destructive">{te("fetchReports")}</p>
                ) : salesQuery.data.length === 0 ? (
                  <EmptyState icon={BarChart3} title={t("emptyTitle")} />
                ) : (
                  <ChartContainer config={salesChartConfig} className="h-80 w-full">
                    <BarChart data={salesChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} barGap={8}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis dataKey="date" tickLine={false} axisLine={false} tickFormatter={(value: string) => formatDate(value, locale)} />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        width={56}
                        tickFormatter={(value: number) => `$${formatNumber(value, locale, { maximumFractionDigits: 0 })}`}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Legend />
                      <Bar dataKey="sales" fill="var(--color-sales)" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="profit" fill="var(--color-profit)" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <div className="grid gap-6 lg:grid-cols-2">
            <motion.div variants={itemVariants}>
              <Card className="h-full shadow-none">
                <CardHeader className="gap-1 border-b">
                  <CardTitle className="text-base font-semibold">{t("topProducts")}</CardTitle>
                  <CardDescription>{t("topProductsDescription")}</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  {topProductsQuery.isPending ? (
                    <div className="h-40 animate-pulse rounded-md bg-muted" />
                  ) : topProductsQuery.isError ? (
                    <p role="alert" className="py-6 text-sm text-destructive">{te("fetchReports")}</p>
                  ) : (
                    <ReportDataTable
                      value={topProductsQuery.data}
                      emptyMessage={t("noProductsSold")}
                      invalidMessage={te("fetchReports")}
                      locale={locale}
                    />
                  )}
                </CardContent>
              </Card>
            </motion.div>

            <motion.div variants={itemVariants}>
              <Card className="h-full shadow-none">
                <CardHeader className="gap-1 border-b">
                  <CardTitle className="text-base font-semibold">{t("orderStatus")}</CardTitle>
                  <CardDescription>{t("orderStatusDescription")}</CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  {totalOrders === 0 ? (
                    <EmptyState
                      icon={ShoppingBag}
                      title={t("noOrders")}
                      action={<Button render={<Link href="/orders/add-order" />}>{t("newOrder")}</Button>}
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-6 sm:flex-row">
                      <ChartContainer config={statusChartConfig} className="aspect-square h-48 shrink-0">
                        <PieChart>
                          <ChartTooltip content={<ChartTooltipContent nameKey="name" hideLabel />} />
                          <Pie data={statusData} dataKey="value" nameKey="label" innerRadius={52} outerRadius={82} strokeWidth={2}>
                            {statusData.map((item) => <Cell key={item.key} fill={item.color} />)}
                          </Pie>
                        </PieChart>
                      </ChartContainer>
                      <div className="w-full space-y-4">
                        {statusData.map((item) => {
                          const percentage = totalOrders > 0 ? (item.value / totalOrders) * 100 : 0;
                          return (
                            <div key={item.key} className="flex items-center gap-3 text-sm">
                              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                              <span className="min-w-0 flex-1 truncate">{item.label}</span>
                              <span className="font-semibold tabular-nums">{formatNumber(item.value, locale)}</span>
                              <span className="w-10 shrink-0 text-end text-xs text-muted-foreground tabular-nums">
                                {formatNumber(percentage, locale, { maximumFractionDigits: 0 })}%
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {([
              ["byUnits", productPerformanceQuery.data?.byUnits],
              ["byRevenue", productPerformanceQuery.data?.byRevenue],
              ["byProfit", productPerformanceQuery.data?.byProfit],
            ] as const).map(([key, value]) => {
              return (
                <motion.div key={key} variants={itemVariants}>
                  <Card className="h-full shadow-none">
                    <CardHeader className="border-b">
                      <CardTitle className="text-base font-semibold">
                        {ti(key)}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                      {productPerformanceQuery.isPending ? (
                        <div className="h-32 animate-pulse rounded-md bg-muted" />
                      ) : productPerformanceQuery.isError ? (
                        <p role="alert" className="text-sm text-destructive">
                          {te("fetchReports")}
                        </p>
                      ) : (
                        <ReportDataTable
                          value={value}
                          emptyMessage={t("noProductsSold")}
                          invalidMessage={te("fetchReports")}
                          locale={locale}
                        />
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          <motion.div variants={itemVariants}>
            <Card className="shadow-none">
              <CardHeader className="gap-1 border-b">
                <CardTitle className="text-base font-semibold">{t("businessSnapshot")}</CardTitle>
                <CardDescription>{t("businessSnapshotDescription")}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                <MetricTile label={tStatus("pending")} value={formatNumber(summary?.pendingOrders ?? 0, locale)} tone="warning" />
                <MetricTile label={tStatus("delivered")} value={formatNumber(summary?.deliveredOrders ?? 0, locale)} tone="success" />
                <MetricTile label={tStatus("cancelled")} value={formatNumber(summary?.cancelledOrders ?? 0, locale)} tone="destructive" />
                <MetricTile
                  label={t("deliveryRate")}
                  value={deliveryQuery.isError || deliveryRate === undefined ? "—" : `${formatNumber(deliveryRate, locale, { maximumFractionDigits: 1 })}%`}
                  hint={deliveryQuery.isPending ? ti("loading") : undefined}
                />
                <MetricTile label={t("deliveryCollected")} value={metricText(summary?.deliveryCharged, locale)} />
                <MetricTile label={t("deliveryCost")} value={metricText(summary?.actualDeliveryCost, locale)} />
              </CardContent>
            </Card>
          </motion.div>

          {productPerformanceQuery.isError && (
            <p role="alert" className="text-sm text-destructive">{te("fetchReports")}</p>
          )}
        </>
      )}
    </motion.div>
  );
}
