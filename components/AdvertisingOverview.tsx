"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DollarSign,
  Megaphone,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import AdvertisingTrendChart from "@/components/AdvertisingTrendChart";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  getAds,
  getAdvertisingPerformanceList,
  getSalesByDayReport,
  syncAds,
  type Ad,
  type DateRange,
  type JsonValue,
  type ReportMetric,
  type ReportRange,
} from "@/lib/api";
import { formatCurrency, formatNumber, formatPercent, type AppLocale } from "@/lib/format";
import { useAppToast } from "@/lib/toast";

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

type JsonRecord = Record<string, JsonValue>;
type SortKey = "spend" | "revenue" | "netProfit";

type AdRow = {
  id: number;
  externalAdId?: string | null;
  performance?: JsonValue;
};

function asRecord(value: JsonValue | undefined): JsonRecord | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value
    : undefined;
}

function metricNumber(value: JsonValue | ReportMetric | null | undefined): number | undefined {
  if (typeof value !== "number" && typeof value !== "string") {
    return undefined;
  }
  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function readMetric(row: JsonValue | undefined, key: string): JsonValue | undefined {
  const record = asRecord(row);
  const summary = asRecord(record?.summary);
  return record?.[key] ?? summary?.[key];
}

function readAdId(value: JsonValue): number | undefined {
  const record = asRecord(value);
  const ad = asRecord(record?.ad);
  const id = metricNumber(record?.adId ?? ad?.id ?? record?.id);
  return id !== undefined && Number.isInteger(id) && id > 0 ? id : undefined;
}

function buildAdRows(ads: Ad[] | undefined, performance: JsonValue[] | undefined): AdRow[] {
  const rows = new Map<number, AdRow>();
  for (const ad of ads ?? []) {
    rows.set(ad.id, {
      id: ad.id,
      externalAdId: ad.externalAdId,
    });
  }
  for (const entry of performance ?? []) {
    const id = readAdId(entry);
    if (id === undefined) {
      continue;
    }
    const row = rows.get(id) ?? { id };
    row.performance = entry;
    const record = asRecord(entry);
    const ad = asRecord(record?.ad);
    const externalAdId = record?.externalAdId ?? ad?.externalAdId;
    if (typeof externalAdId === "string") {
      row.externalAdId = externalAdId;
    }
    rows.set(id, row);
  }
  return [...rows.values()];
}

function displayMetric(
  value: JsonValue | ReportMetric | null | undefined,
  locale: AppLocale,
  currency = false,
): string {
  const numeric = metricNumber(value);
  if (numeric === undefined) {
    return "—";
  }
  return currency ? formatCurrency(numeric, locale) : formatNumber(numeric, locale);
}

function MetricTile({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "success" | "warning" | "destructive";
}) {
  const toneClass = {
    default: "text-foreground",
    success: "text-success",
    warning: "text-warning",
    destructive: "text-destructive",
  }[tone];

  return (
    <div className="min-w-0 rounded-lg border bg-card p-4">
      <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
      <p className={`mt-1.5 truncate text-lg font-semibold tabular-nums ${toneClass}`}>
        {value}
      </p>
    </div>
  );
}

export default function AdvertisingOverview() {
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const tc = useTranslations("common");
  const locale = useLocale() as AppLocale;
  const queryClient = useQueryClient();
  const toast = useAppToast();
  const [range, setRange] = useState<ReportRange>("last-7-days");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("netProfit");
  const [syncOpen, setSyncOpen] = useState(false);

  const customRangeInvalid = range === "custom" && Boolean(from && to && from > to);
  const enabled =
    range !== "custom" || Boolean(from && to && from <= to);
  const dateRange: DateRange = {
    range,
    ...(range === "custom" && from && to ? { from, to } : {}),
  };

  const adsQuery = useQuery({
    queryKey: ["ads"],
    queryFn: getAds,
    staleTime: 30_000,
  });
  const performanceQuery = useQuery({
    queryKey: ["advertisingPerformance", "overview", dateRange],
    queryFn: () => getAdvertisingPerformanceList(dateRange),
    enabled,
    staleTime: 30_000,
  });
  const dailyQuery = useQuery({
    queryKey: ["reports", "sales-by-day", dateRange],
    queryFn: () => getSalesByDayReport(dateRange),
    enabled,
    staleTime: 30_000,
  });

  const syncMutation = useMutation({
    mutationFn: syncAds,
    onSuccess: async () => {
      toast.success("windsorSyncDone");
      setSyncOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["ads"] }),
        queryClient.invalidateQueries({ queryKey: ["advertisingPerformance"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
    onError: (error) => toast.error(error, "syncWindsor"),
  });

  const adRows = useMemo(
    () => buildAdRows(adsQuery.data, performanceQuery.data?.data),
    [adsQuery.data, performanceQuery.data],
  );
  const visibleRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const filtered = adRows.filter((row) =>
      `${row.id} ${row.externalAdId ?? ""}`.toLocaleLowerCase().includes(query),
    );
    const sortField =
      sortKey === "spend"
        ? "advertisingSpend"
        : sortKey === "revenue"
          ? "productRevenue"
          : "netProfitAfterAdvertising";
    return filtered.sort((left, right) => {
      const leftValue = metricNumber(readMetric(left.performance, sortField));
      const rightValue = metricNumber(readMetric(right.performance, sortField));
      if (leftValue === undefined) return rightValue === undefined ? 0 : 1;
      if (rightValue === undefined) return -1;
      return rightValue - leftValue;
    });
  }, [adRows, search, sortKey]);

  const summary = performanceQuery.data?.summary;
  const money = (value: ReportMetric | null | undefined) =>
    displayMetric(value, locale, true);
  const count = (value: number | null | undefined) =>
    displayMetric(value, locale);
  const summaryNetProfit = metricNumber(summary?.netProfitAfterAdvertising);
  const chartData = (dailyQuery.data ?? []).map((item) => ({
    date: item.date,
    spend: metricNumber(item.windsorAdvertisingSpend) ?? null,
    revenue: metricNumber(item.productRevenue) ?? null,
    netProfit: metricNumber(item.netProfitAfterAdvertising) ?? null,
  }));
  const syncTimestamp = syncMutation.isSuccess
    ? Date.parse(syncMutation.data.syncedAt)
    : Number.NaN;
  const syncedAt = Number.isFinite(syncTimestamp)
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Beirut",
        numberingSystem: "latn",
      }).format(syncTimestamp)
    : undefined;

  const primaryMetrics = [
    {
      label: ti("netProfitAfterAdvertising"),
      value: money(summary?.netProfitAfterAdvertising),
      icon:
        summaryNetProfit !== undefined && summaryNetProfit < 0
          ? TrendingDown
          : TrendingUp,
      tone:
        summaryNetProfit === undefined
          ? "default"
          : summaryNetProfit < 0
            ? "destructive"
            : "success",
    },
    {
      label: ti("profitBeforeAdvertising"),
      value: money(summary?.profitBeforeAdvertising),
      icon: TrendingUp,
      tone: "primary",
    },
    {
      label: ti("advertisingSpend"),
      value: money(summary?.advertisingSpend),
      icon: DollarSign,
      tone: "warning",
    },
  ] as const;

  const operationalMetrics = [
    [ti("adCount"), count(summary?.adCount)],
    [ti("linkedOrders"), count(summary?.linkedOrders)],
    [ti("deliveredOrders"), count(summary?.deliveredOrders)],
    [ti("cancelledOrders"), count(summary?.cancelledOrders)],
    [ti("pendingOrders"), count(summary?.pendingOrders)],
  ];
  const financialMetrics = [
    [ti("productRevenue"), money(summary?.productRevenue)],
    [ti("productCost"), money(summary?.productCost)],
    [ti("actualDeliveryCost"), money(summary?.actualDeliveryCost)],
    [ti("deliveryCharged"), money(summary?.deliveryCharged)],
    [ti("allocatedAdvertisingSpend"), money(summary?.allocatedAdvertisingSpend)],
    [ti("unallocatedAdvertisingSpend"), money(summary?.unallocatedAdvertisingSpend)],
  ];

  function metricCell(row: AdRow, key: string, currency = false) {
    return displayMetric(readMetric(row.performance, key), locale, currency);
  }

  function spendCell(row: AdRow) {
    return displayMetric(
      readMetric(row.performance, "advertisingSpend") ??
        readMetric(row.performance, "windsorAdvertisingSpend"),
      locale,
      true,
    );
  }

  return (
    <div className="mx-auto w-full max-w-400 space-y-7">
      <PageHeader
        title={ti("adsTitle")}
        description={ti("adsDescription")}
        actions={
          <Button variant="outline" onClick={() => setSyncOpen(true)}>
            <RefreshCw className="size-4" />
            {ti("syncAds")}
          </Button>
        }
      />

      <Card className="border-primary/20 bg-primary/5 shadow-none">
        <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">{ti("spendSourceNote")}</p>
          {syncedAt && (
            <p className="shrink-0 text-xs text-muted-foreground">
              {ti("lastSuccessfulSync", { date: syncedAt })}
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="flex flex-col gap-4 border-b sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">{ti("performanceTitle")}</CardTitle>
            <CardDescription>{ti("performanceDescription")}</CardDescription>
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
                    onChange={(event) => setFrom(event.target.value)}
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>{ti("to")}</span>
                  <Input
                    type="date"
                    value={to}
                    min={from || undefined}
                    onChange={(event) => setTo(event.target.value)}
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
          ) : performanceQuery.isError && !performanceQuery.data ? (
            <ErrorState
              description={te("fetchInsights")}
              onRetry={() => void performanceQuery.refetch()}
            />
          ) : performanceQuery.isPending || !performanceQuery.data ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="h-24 animate-pulse rounded-lg border bg-card" />
              ))}
            </div>
          ) : (
            <>
              <section aria-labelledby="ads-headline-metrics">
                <h2 id="ads-headline-metrics" className="sr-only">
                  {ti("headlineMetrics")}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {primaryMetrics.map((metric) => (
                    <StatCard
                      key={metric.label}
                      label={metric.label}
                      value={metric.value}
                      icon={metric.icon}
                      tone={metric.tone}
                    />
                  ))}
                </div>
              </section>

              <section className="space-y-3" aria-labelledby="ads-order-metrics">
                <h2 id="ads-order-metrics" className="text-sm font-semibold">
                  {ti("orderPerformance")}
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {operationalMetrics.map(([label, value]) => (
                    <MetricTile key={label} label={label} value={value} />
                  ))}
                </div>
              </section>

              <section className="space-y-3" aria-labelledby="ads-financial-metrics">
                <h2 id="ads-financial-metrics" className="text-sm font-semibold">
                  {ti("financialPerformance")}
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {financialMetrics.map(([label, value]) => (
                    <MetricTile key={label} label={label} value={value} />
                  ))}
                </div>
              </section>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">{ti("dailyPerformance")}</CardTitle>
          <CardDescription>{ti("dailyAdvertisingDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          {!enabled ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {ti("chooseCustomDates")}
            </p>
          ) : dailyQuery.isPending && !dailyQuery.data ? (
            <div className="h-72 animate-pulse rounded-lg bg-muted" />
          ) : dailyQuery.isError && !dailyQuery.data ? (
            <ErrorState
              description={te("fetchInsights")}
              onRetry={() => void dailyQuery.refetch()}
            />
          ) : (
            <AdvertisingTrendChart
              data={chartData}
              locale={locale}
              labels={{
                spend: ti("windsorSpend"),
                revenue: ti("productRevenue"),
                netProfit: ti("netProfitAfterAdvertising"),
              }}
              emptyMessage={ti("noDailyPerformance")}
            />
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="flex flex-col gap-3 border-b lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">{ti("adsPerformanceTable")}</CardTitle>
            <CardDescription>{ti("adsTableDescription")}</CardDescription>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={ti("searchAds")}
                aria-label={ti("searchAds")}
                className="ps-9"
              />
            </label>
            <label className="space-y-1">
              <span className="sr-only">{ti("sortAds")}</span>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={sortKey}
                aria-label={ti("sortAds")}
                onChange={(event) => setSortKey(event.target.value as SortKey)}
              >
                <option value="netProfit">{ti("sortByNetProfit")}</option>
                <option value="spend">{ti("sortBySpend")}</option>
                <option value="revenue">{ti("sortByRevenue")}</option>
              </select>
            </label>
          </div>
        </CardHeader>
        <CardContent className="pt-5">
          {performanceQuery.isPending && !performanceQuery.data ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="h-12 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
          ) : performanceQuery.isError && !performanceQuery.data ? (
            <ErrorState
              description={te("fetchInsights")}
              onRetry={() => void performanceQuery.refetch()}
            />
          ) : visibleRows.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title={search ? ti("noAdsMatch") : ti("noAds")}
              description={search ? undefined : ti("noPerformanceRecords")}
            />
          ) : (
            <>
              {performanceQuery.isFetching && (
                <p role="status" className="mb-3 text-xs text-muted-foreground">
                  {tc("loading")}
                </p>
              )}
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>{ti("adId")}</TableHead>
                      <TableHead>{ti("advertisingSpend")}</TableHead>
                      <TableHead>{ti("spendCoverage")}</TableHead>
                      <TableHead>{ti("linkedOrders")}</TableHead>
                      <TableHead>{ti("deliveredOrders")}</TableHead>
                      <TableHead>{ti("cancelledOrders")}</TableHead>
                      <TableHead>{ti("pendingOrders")}</TableHead>
                      <TableHead>{ti("productRevenue")}</TableHead>
                      <TableHead>{ti("productCost")}</TableHead>
                      <TableHead>{ti("actualDeliveryCost")}</TableHead>
                      <TableHead>{ti("deliveryCharged")}</TableHead>
                      <TableHead>{ti("profitBeforeAdvertising")}</TableHead>
                      <TableHead>{ti("netProfitAfterAdvertising")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleRows.map((row) => {
                      const coverage = metricNumber(
                        readMetric(row.performance, "advertisingSpendCoverage"),
                      );
                      const netProfit = metricNumber(
                        readMetric(row.performance, "netProfitAfterAdvertising"),
                      );
                      return (
                        <TableRow key={row.id}>
                          <TableCell>
                            <Link
                              href={`/advertising/${row.id}`}
                              className="font-medium text-primary hover:underline"
                            >
                              #{formatNumber(row.id, locale)}
                            </Link>
                            {row.externalAdId && (
                              <p className="text-xs text-muted-foreground">
                                {row.externalAdId}
                              </p>
                            )}
                          </TableCell>
                          <TableCell>{spendCell(row)}</TableCell>
                          <TableCell>
                            {coverage === undefined ? "—" : formatPercent(coverage, locale)}
                          </TableCell>
                          <TableCell>{metricCell(row, "linkedOrders")}</TableCell>
                          <TableCell>
                            {metricCell(row, "deliveredOrders") !== "—"
                              ? metricCell(row, "deliveredOrders")
                              : metricCell(row, "deliveredOrdersCount")}
                          </TableCell>
                          <TableCell>{metricCell(row, "cancelledOrders")}</TableCell>
                          <TableCell>{metricCell(row, "pendingOrders")}</TableCell>
                          <TableCell>{metricCell(row, "productRevenue", true)}</TableCell>
                          <TableCell>{metricCell(row, "productCost", true)}</TableCell>
                          <TableCell>{metricCell(row, "actualDeliveryCost", true)}</TableCell>
                          <TableCell>{metricCell(row, "deliveryCharged", true)}</TableCell>
                          <TableCell
                            className={
                              metricNumber(readMetric(row.performance, "profitBeforeAdvertising")) !== undefined &&
                              Number(readMetric(row.performance, "profitBeforeAdvertising")) < 0
                                ? "text-destructive"
                                : "text-success"
                            }
                          >
                            {metricCell(row, "profitBeforeAdvertising", true)}
                          </TableCell>
                          <TableCell
                            className={
                              netProfit === undefined
                                ? undefined
                                : netProfit < 0
                                  ? "font-semibold text-destructive"
                                  : "font-semibold text-success"
                            }
                          >
                            {metricCell(row, "netProfitAfterAdvertising", true)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="space-y-3 md:hidden">
                {visibleRows.map((row) => {
                  const netProfit = metricNumber(
                    readMetric(row.performance, "netProfitAfterAdvertising"),
                  );
                  return (
                    <Card key={row.id} className="shadow-none">
                      <CardContent className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <Link
                              href={`/advertising/${row.id}`}
                              className="font-semibold text-primary hover:underline"
                            >
                              #{formatNumber(row.id, locale)}
                            </Link>
                            {row.externalAdId && (
                              <p className="text-xs text-muted-foreground">
                                {row.externalAdId}
                              </p>
                            )}
                          </div>
                          <span
                            className={
                              netProfit === undefined
                                ? "font-semibold tabular-nums"
                                : netProfit < 0
                                  ? "font-semibold tabular-nums text-destructive"
                                  : "font-semibold tabular-nums text-success"
                            }
                          >
                            {metricCell(row, "netProfitAfterAdvertising", true)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-3 border-t pt-3 text-sm">
                          <div>
                            <p className="text-xs text-muted-foreground">{ti("advertisingSpend")}</p>
                            <p className="mt-1 font-medium tabular-nums">{spendCell(row)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">{ti("deliveredOrders")}</p>
                            <p className="mt-1 font-medium tabular-nums">{metricCell(row, "deliveredOrders")}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">{ti("productRevenue")}</p>
                            <p className="mt-1 font-medium tabular-nums">{metricCell(row, "productRevenue", true)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">{ti("profitBeforeAdvertising")}</p>
                            <p className="mt-1 font-medium tabular-nums">{metricCell(row, "profitBeforeAdvertising", true)}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={syncOpen} onOpenChange={setSyncOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{ti("syncAds")}</DialogTitle>
            <DialogDescription>{ti("syncAdsWarning")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose
              render={<Button variant="outline" disabled={syncMutation.isPending} />}
            >
              {ti("cancel")}
            </DialogClose>
            <Button
              disabled={syncMutation.isPending}
              onClick={() => syncMutation.mutate()}
            >
              {syncMutation.isPending ? ti("syncing") : ti("confirmSync")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
