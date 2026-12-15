"use client";

import { useReportRange } from "@/hooks/use-report-range";
import { useState } from "react";
import { OverviewControls } from "@/components/dashboard/OverviewControls";
import { FinancialBreakdown } from "@/components/dashboard/FinancialBreakdown";
import StatCard, { ProfitCard, metricStrip } from "@/components/StatCard";
import { getChange, toMetric as metricNumber } from "@/lib/metrics";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { motion } from "motion/react";
import {
  ArrowUp,
  ArrowDown,
  BarChart3,
  DollarSign,
  Package,
  ShoppingBag,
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  type ReportMetric,
} from "@/lib/api";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { containerVariants, itemVariants } from "@/lib/motion";

function metricText(value: ReportMetric | undefined, locale: "en" | "ar") {
  const parsed = metricNumber(value);
  return parsed === undefined ? "—" : formatCurrency(parsed, locale);
}

export default function ReportsPage() {
  const dashboard = useTranslations("dashboard");
  const t = useTranslations("reports");
  const ti = useTranslations("integration");
  const tStatus = useTranslations("status");
  const te = useTranslations("errors");
  const locale = useLocale() as "en" | "ar";
  const range = useReportRange();
  const enabled = Boolean(range.apiRange);
  const dateRange = range.apiRange ?? {};
  function count(value: unknown) {
    const number = metricNumber(value);
    return number === undefined ? "—" : formatNumber(number, locale);
  }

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
  const productPerformanceQuery = useQuery({
    queryKey: ["reports", "product-performance", dateRange],
    queryFn: () => getProductPerformanceReport({ ...dateRange, limit: 10 }),
    enabled,
  });
  const ui = useTranslations("analysisUI");
  const views = [
    ["byUnits", ui("units"), "unitsSold"],
    ["byRevenue", ui("revenue"), "productRevenue"],
    ["byProfit", ui("before"), "profitBeforeAdvertising"],
  ] as const;
  const [view, setView] = useState<(typeof views)[number][0]>("byUnits");
  const [ascending, setAscending] = useState(false);
  const rows = productPerformanceQuery.data?.[view];
  const salesQuery = useQuery({
    queryKey: ["reports", "sales-by-day", dateRange],
    queryFn: () => getSalesByDayReport(dateRange),
    enabled,
  });

  const comparison = range.comparisonApiRange;
  const prior = useQuery({
    queryKey: ["reports", "summary", comparison],
    enabled: Boolean(comparison),
    queryFn: () => getSummaryReport(comparison ?? {}),
  });
  const previous = prior.data?.summary;
  const report = summaryQuery.data;
  const summary = report?.summary;
  const netProfit = metricNumber(summary?.netProfitAfterAdvertising);
  const totalOrders = metricNumber(summary?.totalOrders);
  const statusData = [
    {
      key: "delivered",
      label: tStatus("delivered"),
      value: metricNumber(report?.delivered),
      color: "var(--success)",
    },
    {
      key: "pending",
      label: tStatus("pending"),
      value: metricNumber(report?.pending),
      color: "var(--warning)",
    },
    {
      key: "cancelled",
      label: tStatus("cancelled"),
      value: metricNumber(report?.cancelled),
      color: "var(--destructive)",
    },
  ];
  const statusChartConfig = {
    delivered: { label: tStatus("delivered"), color: "var(--success)" },
    pending: { label: tStatus("pending"), color: "var(--warning)" },
    cancelled: { label: tStatus("cancelled"), color: "var(--destructive)" },
  } satisfies ChartConfig;
  const salesChartConfig = {
    sales: { label: t("chartSales"), color: "var(--series-revenue)" },
    profit: { label: t("chartProfit"), color: "var(--series-profit)" },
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
      className="mx-auto w-full max-w-400 space-y-4"
    >
      <motion.div variants={itemVariants}>
        <PageHeader
          title={t("title")}
          compact
          actions={<OverviewControls range={range} />}
        />
      </motion.div>
      {summaryQuery.isPending ? (
        <ReportsLoading />
      ) : summaryQuery.isError ? (
        <ErrorState
          description={te("reports")}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : (
        <>
          <motion.div variants={itemVariants} className={metricStrip}>
            <ProfitCard
              compact
              lead
              label={ti("storeProfit")}
              amount={netProfit}
              change={getChange(
                netProfit,
                metricNumber(previous?.netProfitAfterAdvertising),
              )}
              hint={
                prior.isError
                  ? dashboard("comparisonFailed")
                  : ti("deliveredBasis")
              }
            />
            <StatCard
              compact
              label={t("productSales")}
              value={metricText(summary?.productRevenue, locale)}
              change={getChange(
                metricNumber(summary?.productRevenue),
                metricNumber(previous?.productRevenue),
              )}
              icon={DollarSign}
              tone="primary"
            />
            <StatCard
              compact
              label={t("totalOrders")}
              value={count(totalOrders)}
              icon={ShoppingBag}
              tone="spend"
              change={getChange(
                totalOrders,
                metricNumber(previous?.totalOrders),
              )}
              hint={ti("createdBasis")}
            />
            <StatCard
              compact
              label={ti("productCount")}
              value={count(report?.productCount)}
              icon={Package}
              tone="spend"
              hint={ti("deliveredBasis")}
            />
          </motion.div>

          <Card className="px-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">
                  {ti("productPerformance")}
                </h2>
                <p className="text-xs text-muted-foreground">{ui("scope")}</p>
              </div>
              <div className="flex max-w-full flex-wrap items-center gap-1 rounded-lg bg-muted p-1 [&_button]:max-sm:px-1.5">
                {views.map(([key, label]) => (
                  <Button
                    key={key}
                    variant="ghost"
                    size="sm"
                    aria-pressed={view === key}
                    className="aria-pressed:bg-card"
                    onClick={() => {
                      setView(key);
                      setAscending(false);
                    }}
                  >
                    {label}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label={ui("direction")}
                  aria-pressed={ascending}
                  onClick={() => setAscending(!ascending)}
                >
                  {ascending ? <ArrowUp /> : <ArrowDown />}
                </Button>
              </div>
            </div>
            {productPerformanceQuery.isError ? (
              <ErrorState
                description={te("fetchReports")}
                onRetry={() => void productPerformanceQuery.refetch()}
              />
            ) : productPerformanceQuery.isPending ? (
              <div className="h-40 bg-muted animate-pulse" />
            ) : (
              <ReportDataTable
                value={ascending ? rows?.slice().reverse() : rows}
                locale={locale}
                emptyMessage={t("noProductsSold")}
                invalidMessage={te("fetchReports")}
                priority={views.find(([key]) => key === view)?.[2]}
              />
            )}
          </Card>
          <FinancialBreakdown summary={summary} isLoading={false} />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <motion.div variants={itemVariants}>
              <Card className="h-full">
                <CardHeader className="gap-1 border-b">
                  <CardTitle className="text-base font-semibold">
                    {t("salesProfit")}
                  </CardTitle>
                  <CardDescription>
                    {ti("reportSalesDescription")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  {salesQuery.isPending ? (
                    <div className="h-80 animate-pulse rounded-md bg-muted" />
                  ) : salesQuery.isError ? (
                    <p role="alert" className="text-sm text-destructive">
                      {te("fetchReports")}
                    </p>
                  ) : salesQuery.data.length === 0 ? (
                    <EmptyState icon={BarChart3} title={t("emptyTitle")} />
                  ) : (
                    <ChartContainer
                      config={salesChartConfig}
                      className="h-64 w-full aspect-auto sm:h-80"
                    >
                      <BarChart
                        style={{ direction: "ltr" }}
                        data={salesChartData}
                        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                        barGap={8}
                      >
                        <CartesianGrid vertical={false} strokeDasharray="3 3" />
                        <XAxis
                          dataKey="date"
                          tickLine={false}
                          tick={{ fill: "var(--muted-foreground)" }}
                          axisLine={false}
                          tickFormatter={(value: string) =>
                            formatDate(value, locale)
                          }
                        />
                        <YAxis
                          tickLine={false}
                          tick={{ fill: "var(--muted-foreground)" }}
                          axisLine={false}
                          width={56}
                          tickFormatter={(value: number) =>
                            `$${formatNumber(value, locale, { maximumFractionDigits: 0 })}`
                          }
                        />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Legend
                          formatter={(key) =>
                            key === "sales" ? t("chartSales") : t("chartProfit")
                          }
                        />
                        <Bar
                          dataKey="sales"
                          fill="var(--color-sales)"
                          radius={[3, 3, 0, 0]}
                        />
                        <Bar
                          dataKey="profit"
                          fill="var(--color-profit)"
                          radius={[3, 3, 0, 0]}
                        />
                      </BarChart>
                    </ChartContainer>
                  )}
                </CardContent>
              </Card>
            </motion.div>

            <motion.div variants={itemVariants}>
              <Card className="h-full shadow-none">
                <CardHeader className="gap-1 border-b">
                  <CardTitle className="text-base font-semibold">
                    {t("orderStatus")}
                  </CardTitle>
                  <span className="text-sm font-medium">
                    {t("deliveryRate")} ·{" "}
                    {deliveryQuery.isPending
                      ? ti("loading")
                      : deliveryRate === undefined
                        ? "—"
                        : formatNumber(deliveryRate, locale, {
                            maximumFractionDigits: 1,
                          }) + "%"}
                  </span>
                  <CardDescription>
                    {t("orderStatusDescription")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  {totalOrders === undefined ||
                  statusData.some((item) => item.value === undefined) ? (
                    "—"
                  ) : totalOrders === 0 ? (
                    <EmptyState
                      icon={ShoppingBag}
                      title={t("noOrders")}
                      action={
                        <Button render={<Link href="/orders/add-order" />}>
                          {t("newOrder")}
                        </Button>
                      }
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-6 sm:flex-row">
                      <ChartContainer
                        config={statusChartConfig}
                        className="aspect-square h-48 shrink-0"
                      >
                        <PieChart>
                          <ChartTooltip
                            content={
                              <ChartTooltipContent nameKey="name" hideLabel />
                            }
                          />
                          <Pie
                            data={statusData}
                            dataKey="value"
                            nameKey="label"
                            innerRadius={52}
                            outerRadius={82}
                            strokeWidth={2}
                          >
                            {statusData.map((item) => (
                              <Cell key={item.key} fill={item.color} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ChartContainer>
                      <div className="w-full space-y-4">
                        {statusData.map((item) => {
                          const percentage =
                            item.value === undefined
                              ? undefined
                              : (item.value / totalOrders) * 100;
                          return (
                            <div
                              key={item.key}
                              className="flex items-center gap-3 text-sm"
                            >
                              <span
                                className="size-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: item.color }}
                              />
                              <span className="min-w-0 flex-1 truncate">
                                {item.label}
                              </span>
                              <span className="font-semibold tabular-nums">
                                {count(item.value)}
                              </span>
                              <span className="w-10 shrink-0 text-end text-xs text-muted-foreground tabular-nums">
                                {percentage === undefined
                                  ? "—"
                                  : formatNumber(percentage, locale, {
                                      maximumFractionDigits: 1,
                                    }) + "%"}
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
        </>
      )}
    </motion.div>
  );
}
