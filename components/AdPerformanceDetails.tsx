"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { DollarSign, ShoppingBag, TrendingDown, TrendingUp } from "lucide-react";

import AdvertisingTrendChart, {
  type AdvertisingTrendPoint,
} from "@/components/AdvertisingTrendChart";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import ReportDataTable from "@/components/ReportDataTable";
import StatCard from "@/components/StatCard";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/Pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import {
  getAd,
  getAdvertisingPerformance,
  type DateRange,
  type JsonValue,
  type OrderStatus,
  type ReportRange,
} from "@/lib/api";
import { formatCurrency, formatDate, formatNumber, formatPercent, type AppLocale } from "@/lib/format";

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
const LINKED_ORDER_PAGE_SIZE = 10;

type JsonRecord = Record<string, JsonValue>;

function asRecord(value: JsonValue | undefined): JsonRecord | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value
    : undefined;
}

function asRows(value: JsonValue | undefined): JsonValue[] | undefined {
  if (Array.isArray(value)) {
    return value;
  }
  const record = asRecord(value);
  return Array.isArray(record?.data) ? record.data : undefined;
}

function metricNumber(value: JsonValue | undefined): number | undefined {
  if (typeof value !== "number" && typeof value !== "string") {
    return undefined;
  }
  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

function formatMetric(
  value: JsonValue | undefined,
  locale: AppLocale,
  currency = false,
): string {
  const numeric = metricNumber(value);
  if (numeric === undefined) {
    return "—";
  }
  return currency ? formatCurrency(numeric, locale) : formatNumber(numeric, locale);
}

function getSummaryValue(
  root: JsonRecord | undefined,
  summary: JsonRecord | undefined,
  key: string,
): JsonValue | undefined {
  return summary?.[key] ?? root?.[key];
}

function getTrendPoints(value: JsonValue | undefined): AdvertisingTrendPoint[] {
  return (asRows(value) ?? []).flatMap((row) => {
    const record = asRecord(row);
    if (!record || typeof record.date !== "string") {
      return [];
    }
    return [
      {
        date: record.date,
        spend:
          metricNumber(record.windsorAdvertisingSpend ?? record.advertisingSpend) ??
          null,
        revenue: metricNumber(record.productRevenue) ?? null,
        netProfit: metricNumber(record.netProfitAfterAdvertising) ?? null,
      },
    ];
  });
}

function isOrderStatus(value: JsonValue | undefined): value is OrderStatus {
  return (
    value === "pending" || value === "delivered" || value === "cancelled"
  );
}

function linkedOrderSource(value: JsonValue): JsonRecord {
  const row = asRecord(value);
  const nested = asRecord(row?.order);
  return nested ?? row ?? {};
}

function positiveInteger(value: JsonValue | undefined): number | undefined {
  const numeric = metricNumber(value);
  return numeric !== undefined && Number.isInteger(numeric) && numeric > 0
    ? numeric
    : undefined;
}

function paginationInfo(
  root: JsonRecord | undefined,
  linkedOrders: JsonValue | undefined,
  page: number,
) {
  const linkedRecord = asRecord(linkedOrders);
  const metadata =
    asRecord(linkedRecord?.meta) ??
    asRecord(linkedRecord?.pagination) ??
    asRecord(root?.linkedOrdersPagination) ??
    asRecord(root?.pagination);
  const totalPages = positiveInteger(metadata?.totalPages);
  if (totalPages === undefined) {
    return undefined;
  }
  const currentPage =
    positiveInteger(metadata?.page) ??
    positiveInteger(metadata?.currentPage) ??
    page;
  const hasPreviousPage =
    typeof metadata?.hasPreviousPage === "boolean"
      ? metadata.hasPreviousPage
      : currentPage > 1;
  const hasNextPage =
    typeof metadata?.hasNextPage === "boolean"
      ? metadata.hasNextPage
      : currentPage < totalPages;
  return { currentPage, totalPages, hasPreviousPage, hasNextPage };
}

function ProductPerformanceSection({
  value,
  locale,
  title,
  emptyMessage,
  invalidMessage,
}: {
  value: JsonValue | undefined;
  locale: AppLocale;
  title: string;
  emptyMessage: string;
  invalidMessage: string;
}) {
  return (
    <Card className="shadow-none">
      <CardHeader className="border-b">
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        <ReportDataTable
          value={value}
          emptyMessage={emptyMessage}
          invalidMessage={invalidMessage}
          locale={locale}
        />
      </CardContent>
    </Card>
  );
}

export default function AdPerformanceDetails() {
  const { id: idParam } = useParams<{ id: string }>();
  const id = Number(idParam);
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale() as AppLocale;
  const [range, setRange] = useState<ReportRange>("last-7-days");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const customRangeInvalid = range === "custom" && Boolean(from && to && from > to);
  const enabled =
    range !== "custom" || Boolean(from && to && from <= to);
  const dateRange: DateRange = {
    range,
    page,
    limit: LINKED_ORDER_PAGE_SIZE,
    ...(range === "custom" && from && to ? { from, to } : {}),
  };

  const adQuery = useQuery({
    queryKey: ["ad", id],
    queryFn: () => getAd(id),
    enabled: Number.isInteger(id) && id > 0,
    staleTime: 60_000,
  });
  const performanceQuery = useQuery({
    queryKey: ["advertisingPerformance", id, dateRange],
    queryFn: () => getAdvertisingPerformance(id, dateRange),
    enabled: Number.isInteger(id) && id > 0 && enabled,
    staleTime: 30_000,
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

  const result = performanceQuery.data;
  const root = asRecord(result);
  const summary = asRecord(root?.summary);
  const linkedOrdersValue = root?.linkedOrders;
  const linkedOrders = asRows(linkedOrdersValue);
  const pagination = paginationInfo(root, linkedOrdersValue, page);
  const productPerformance = asRecord(root?.productPerformance);
  const trend = getTrendPoints(root?.dailyPerformance);
  const spendCoverage = metricNumber(adQuery.data.advertisingSpendCoverage);
  const periodNetProfit = metricNumber(
    getSummaryValue(root, summary, "netProfitAfterAdvertising"),
  );

  const primaryMetrics = [
    {
      key: "advertisingSpend",
      label: ti("advertisingSpend"),
      icon: DollarSign,
      tone: "warning",
      currency: true,
    },
    {
      key: "profitBeforeAdvertising",
      label: ti("profitBeforeAdvertising"),
      icon: TrendingUp,
      tone: "primary",
      currency: true,
    },
    {
      key: "netProfitAfterAdvertising",
      label: ti("netProfitAfterAdvertising"),
      icon: periodNetProfit !== undefined && periodNetProfit < 0 ? TrendingDown : TrendingUp,
      tone:
        periodNetProfit === undefined
          ? "default"
          : periodNetProfit < 0
            ? "destructive"
            : "success",
      currency: true,
    },
  ] as const;
  const orderMetrics = [
    ["linkedOrders", ti("linkedOrders")],
    ["deliveredOrders", ti("deliveredOrders")],
    ["cancelledOrders", ti("cancelledOrders")],
    ["pendingOrders", ti("pendingOrders")],
  ] as const;
  const financialMetrics = [
    ["productRevenue", ti("productRevenue")],
    ["productCost", ti("productCost")],
    ["actualDeliveryCost", ti("actualDeliveryCost")],
    ["deliveryCharged", ti("deliveryCharged")],
    ["allocatedAdvertisingSpend", ti("allocatedAdvertisingSpend")],
    ["unallocatedAdvertisingSpend", ti("unallocatedAdvertisingSpend")],
  ] as const;
  const productSections = productPerformance
    ? ([
        ["byUnits", ti("byUnits")],
        ["byRevenue", ti("byRevenue")],
        ["byProfit", ti("byProfit")],
      ] as const).filter(([key]) => Array.isArray(productPerformance[key]))
    : [];
  const directProductRows = asRows(root?.productPerformance);
  const orderNumber = (row: JsonValue) => {
    const source = linkedOrderSource(row);
    const value = source.orderNumber ?? source.orderId ?? source.id;
    return typeof value === "number" || typeof value === "string"
      ? String(value)
      : "—";
  };

  return (
    <div className="mx-auto w-full max-w-400 space-y-7">
      <PageHeader
        title={adQuery.data.adName || adQuery.data.externalAdId || ti("adRecord")}
        description={ti("adDetailsTitle", { id })}
        actions={
          <Button variant="outline" render={<Link href="/advertising" />}>
            {ti("backToAdvertising")}
          </Button>
        }
      />

      <Card className="border-primary/20 bg-primary/5 shadow-none">
        <CardContent className="p-4 text-sm">
          {ti("spendSourceNote")}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">{ti("adRecord")}</CardTitle>
          <CardDescription>{ti("adRecordScope")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 pt-5 sm:grid-cols-3">
          <StatCard
            label={ti("totalSpend")}
            value={formatMetric(adQuery.data.totalSpend, locale, true)}
            icon={DollarSign}
          />
          <StatCard
            label={ti("windsorSpend")}
            value={formatMetric(adQuery.data.windsorAdvertisingSpend, locale, true)}
            icon={ShoppingBag}
          />
          <StatCard
            label={ti("spendCoverage")}
            value={spendCoverage === undefined ? "—" : formatPercent(spendCoverage, locale)}
            icon={TrendingUp}
          />
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="flex flex-col gap-4 border-b sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">{ti("performanceTitle")}</CardTitle>
            <CardDescription>{ti("dateBasisNote")}</CardDescription>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1.5 text-sm font-medium">
              <span>{ti("dateRange")}</span>
              <select
                className="h-9 w-full min-w-40 rounded-md border border-input bg-background px-3"
                value={range}
                onChange={(event) => {
                  const nextRange = event.target.value as ReportRange;
                  setRange(nextRange);
                  setPage(1);
                  if (nextRange !== "custom") {
                    setFrom("");
                    setTo("");
                  }
                }}
              >
                {RANGE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {ti(`ranges.${option}`)}
                  </option>
                ))}
              </select>
            </label>
            {range === "custom" && (
              <>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>{ti("from")}</span>
                  <Input
                    type="date"
                    value={from}
                    max={to || undefined}
                    onChange={(event) => {
                      setFrom(event.target.value);
                      setPage(1);
                    }}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>{ti("to")}</span>
                  <Input
                    type="date"
                    value={to}
                    min={from || undefined}
                    onChange={(event) => {
                      setTo(event.target.value);
                      setPage(1);
                    }}
                  />
                </label>
              </>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-7 pt-5">
          {customRangeInvalid && (
            <p role="alert" className="text-sm text-destructive">
              {ti("invalidDateRange")}
            </p>
          )}
          {!enabled ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {ti("chooseCustomDates")}
            </p>
          ) : performanceQuery.isError && !result ? (
            <ErrorState
              description={te("fetchInsights")}
              onRetry={() => void performanceQuery.refetch()}
            />
          ) : performanceQuery.isPending && !result ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className="h-24 animate-pulse rounded-lg border bg-card" />
                ))}
              </div>
              <div className="h-72 animate-pulse rounded-lg bg-muted" />
            </div>
          ) : (
            <>
              <section className="space-y-3">
                <h2 className="text-sm font-semibold">{ti("headlineMetrics")}</h2>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {primaryMetrics.map((metric) => (
                    <StatCard
                      key={metric.key}
                      label={metric.label}
                      value={formatMetric(
                        getSummaryValue(root, summary, metric.key),
                        locale,
                        metric.currency,
                      )}
                      icon={metric.icon}
                      tone={metric.tone}
                    />
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold">{ti("orderPerformance")}</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {orderMetrics.map(([key, label]) => (
                    <Card key={key} className="shadow-none">
                      <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">{label}</p>
                        <p className="mt-1 text-lg font-semibold tabular-nums">
                          {formatMetric(getSummaryValue(root, summary, key), locale)}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold">{ti("financialPerformance")}</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {financialMetrics.map(([key, label]) => (
                    <Card key={key} className="shadow-none">
                      <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">{label}</p>
                        <p className="mt-1 text-lg font-semibold tabular-nums">
                          {formatMetric(getSummaryValue(root, summary, key), locale, true)}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold">{ti("dailyPerformance")}</h2>
                <AdvertisingTrendChart
                  data={trend}
                  locale={locale}
                  labels={{
                    spend: ti("windsorSpend"),
                    revenue: ti("productRevenue"),
                    netProfit: ti("netProfitAfterAdvertising"),
                  }}
                  emptyMessage={ti("noDailyPerformance")}
                />
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold">{ti("productPerformance")}</h2>
                {productSections.length > 0 ? (
                  <div className="grid gap-4 xl:grid-cols-2">
                    {productSections.map(([key, title]) => (
                      <ProductPerformanceSection
                        key={key}
                        value={productPerformance?.[key]}
                        locale={locale}
                        title={title}
                        emptyMessage={ti("notAvailable")}
                        invalidMessage={te("fetchInsights")}
                      />
                    ))}
                  </div>
                ) : directProductRows ? (
                  <ProductPerformanceSection
                    value={root?.productPerformance}
                    locale={locale}
                    title={ti("productPerformance")}
                    emptyMessage={ti("notAvailable")}
                    invalidMessage={te("fetchInsights")}
                  />
                ) : (
                  <p className="py-5 text-sm text-muted-foreground">
                    {ti("notAvailable")}
                  </p>
                )}
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold">{ti("linkedOrders")}</h2>
                {linkedOrders && linkedOrders.length > 0 ? (
                  <>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead>{ti("orderNumber")}</TableHead>
                            <TableHead>{ti("createdAt")}</TableHead>
                            <TableHead>{ti("status")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {linkedOrders.map((row, index) => {
                            const source = linkedOrderSource(row);
                            const orderId =
                              positiveInteger(source.id) ??
                              positiveInteger(source.orderDbId) ??
                              positiveInteger(source.orderId);
                            const createdAt = source.createdAt ?? source.date;
                            const status = isOrderStatus(source.status)
                              ? source.status
                              : undefined;
                            const identifier = orderNumber(row);
                            return (
                              <TableRow key={orderId ?? `${identifier}-${index}`}>
                                <TableCell className="font-medium">
                                  {orderId ? (
                                    <Link
                                      href={`/orders/${orderId}`}
                                      className="text-primary hover:underline"
                                    >
                                      {identifier}
                                    </Link>
                                  ) : (
                                    identifier
                                  )}
                                </TableCell>
                                <TableCell>
                                  {typeof createdAt === "string"
                                    ? formatDate(createdAt, locale)
                                    : "—"}
                                </TableCell>
                                <TableCell>
                                  {status ? <StatusBadge status={status} /> : "—"}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                    {pagination && (
                      <Pagination
                        currentPage={pagination.currentPage}
                        totalPages={pagination.totalPages}
                        hasPreviousPage={pagination.hasPreviousPage}
                        hasNextPage={pagination.hasNextPage}
                        onPrevious={() => setPage((current) => Math.max(1, current - 1))}
                        onNext={() => setPage((current) => current + 1)}
                        onFirst={() => setPage(1)}
                        onLast={() => setPage(pagination.totalPages)}
                        isFetching={performanceQuery.isFetching}
                      />
                    )}
                  </>
                ) : (
                  <p className="py-5 text-sm text-muted-foreground">
                    {ti("noLinkedOrders")}
                  </p>
                )}
              </section>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
