"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DollarSign,
  Megaphone,
  RefreshCw,
  Search,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import AdvertisingTrendChart from "@/components/AdvertisingTrendChart";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  type ReportRange,
} from "@/lib/api";
import { formatCurrency, formatNumber, type AppLocale } from "@/lib/format";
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
type SortKey = "spend" | "costPerDelivered" | "netProfit";

type AdRow = {
  id: number;
  adName?: string | null;
  externalAdId?: string | null;
  performance?: JsonValue;
};

function asRecord(value: unknown): JsonRecord | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : undefined;
}

function metricNumber(value: unknown): number | undefined {
  if (typeof value !== "number" && typeof value !== "string") {
    return undefined;
  }

  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function readMetric(
  row: JsonValue | undefined,
  key: string,
): JsonValue | undefined {
  const record = asRecord(row);
  const summary = asRecord(record?.summary);

  return record?.[key] ?? summary?.[key];
}

function readAdId(value: unknown): number | undefined {
  const record = asRecord(value);
  const ad = asRecord(record?.ad);
  const id = metricNumber(record?.adId ?? ad?.id ?? record?.id);

  return id !== undefined && Number.isInteger(id) && id > 0 ? id : undefined;
}

function buildAdRows(
  ads: Ad[] | undefined,
  performance: JsonValue[] | undefined,
): AdRow[] {
  const rows = new Map<number, AdRow>();

  for (const ad of ads ?? []) {
    rows.set(ad.id, {
      id: ad.id,
      adName: ad.adName,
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

    const adName = record?.adName ?? ad?.adName;

    if (typeof adName === "string") {
      row.adName = adName;
    }

    const externalAdId = record?.externalAdId ?? ad?.externalAdId;

    if (typeof externalAdId === "string") {
      row.externalAdId = externalAdId;
    }

    rows.set(id, row);
  }

  return [...rows.values()];
}

function displayMetric(
  value: JsonValue | undefined,
  locale: AppLocale,
  currency = false,
): string {
  const numeric = metricNumber(value);

  if (numeric === undefined) {
    return "—";
  }

  return currency
    ? formatCurrency(numeric, locale)
    : formatNumber(numeric, locale);
}

function adSpend(row: AdRow): number | undefined {
  return metricNumber(
    readMetric(row.performance, "windsorAdvertisingSpend") ??
      readMetric(row.performance, "advertisingSpend"),
  );
}

function deliveredOrderCount(row: AdRow): number | undefined {
  return metricNumber(
    readMetric(row.performance, "deliveredOrders") ??
      readMetric(row.performance, "deliveredOrdersCount"),
  );
}

function costPerDeliveredOrder(row: AdRow): number | undefined {
  const spend = adSpend(row);
  const deliveredOrders = deliveredOrderCount(row);

  return spend !== undefined &&
    deliveredOrders !== undefined &&
    deliveredOrders > 0
    ? spend / deliveredOrders
    : undefined;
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

  const customRangeInvalid =
    range === "custom" && Boolean(from && to && from > to);

  const enabled = range !== "custom" || Boolean(from && to && from <= to);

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
        queryClient.invalidateQueries({
          queryKey: ["advertisingPerformance"],
        }),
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

    const filtered = adRows.filter((row: AdRow) =>
      `${row.id} ${row.adName ?? ""} ${row.externalAdId ?? ""}`
        .toLocaleLowerCase()
        .includes(query),
    );

    const valueForRow = (row: AdRow) =>
      sortKey === "spend"
        ? adSpend(row)
        : sortKey === "costPerDelivered"
          ? costPerDeliveredOrder(row)
          : metricNumber(
              readMetric(row.performance, "netProfitAfterAdvertising"),
            );

    return filtered.sort((left, right) => {
      const leftValue = valueForRow(left);
      const rightValue = valueForRow(right);

      if (leftValue === undefined) {
        return rightValue === undefined ? 0 : 1;
      }

      if (rightValue === undefined) {
        return -1;
      }

      return sortKey === "costPerDelivered"
        ? leftValue - rightValue
        : rightValue - leftValue;
    });
  }, [adRows, search, sortKey]);

  const summary = performanceQuery.data?.summary;

  const money = (value: JsonValue | undefined) =>
    displayMetric(value, locale, true);

  const count = (value: JsonValue | undefined) => displayMetric(value, locale);

  const totalSpend = metricNumber(summary?.advertisingSpend);
  const deliveredOrders = metricNumber(summary?.deliveredOrders);
  const summaryNetProfit = metricNumber(summary?.netProfitAfterAdvertising);

  const summaryCostPerDeliveredOrder =
    totalSpend !== undefined &&
    deliveredOrders !== undefined &&
    deliveredOrders > 0
      ? formatCurrency(totalSpend / deliveredOrders, locale)
      : "—";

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
      label: ti("advertisingSpend"),
      value: money(summary?.advertisingSpend),
      icon: DollarSign,
      tone: "warning",
    },
    {
      label: ti("deliveredOrders"),
      value: count(summary?.deliveredOrders),
      icon: ShoppingBag,
      tone: "success",
    },
    {
      label: ti("spendPerDeliveredOrder"),
      value: summaryCostPerDeliveredOrder,
      icon: DollarSign,
      tone: "default",
    },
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
  ] as const;

  function metricCell(row: AdRow, key: string, currency = false) {
    return displayMetric(readMetric(row.performance, key), locale, currency);
  }

  function spendCell(row: AdRow) {
    return displayMetric(adSpend(row), locale, true);
  }

  function costPerDeliveredCell(row: AdRow) {
    return displayMetric(costPerDeliveredOrder(row), locale, true);
  }

  return (
    <div className="mx-auto w-full max-w-400 space-y-6">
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

      {/* Windsor sync information */}
      <Card className="shadow-none">
        <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">{ti("spendSourceNote")}</p>

          {syncedAt && (
            <p className="shrink-0 text-xs text-muted-foreground">
              {ti("lastSuccessfulSync", { date: syncedAt })}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Performance summary */}
      <Card className="shadow-none">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">
              {ti("performanceTitle")}
            </CardTitle>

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

        <CardContent className="space-y-4">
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
                <div
                  key={index}
                  className="h-24 animate-pulse rounded-lg border bg-card"
                />
              ))}
            </div>
          ) : (
            <section aria-labelledby="ads-headline-metrics">
              <h2 id="ads-headline-metrics" className="sr-only">
                {ti("headlineMetrics")}
              </h2>

              <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
                {primaryMetrics.map((metric) => (
                  <div key={metric.label} className="bg-card px-4 py-3">
                    <dt className="text-xs text-muted-foreground">
                      {metric.label}
                    </dt>

                    <dd className="mt-1 text-lg font-semibold tracking-tight tabular-nums">
                      {metric.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </CardContent>
      </Card>

      {/* Daily performance chart */}
      <Card className="shadow-none">
        <CardHeader className="space-y-1">
          <CardTitle className="text-base font-semibold">
            {ti("dailyPerformance")}
          </CardTitle>

          <CardDescription>{ti("dailyAdvertisingDescription")}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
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

      {/* Ads performance table */}
      <Card className="shadow-none">
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">
              {ti("adsPerformanceTable")}
            </CardTitle>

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

                <option value="costPerDelivered">
                  {ti("sortByCostPerDelivered")}
                </option>
              </select>
            </label>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {performanceQuery.isPending && !performanceQuery.data ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }, (_, index) => (
                <div
                  key={index}
                  className="h-12 animate-pulse rounded-md bg-muted"
                />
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
                      <TableHead>{ti("adRecord")}</TableHead>
                      <TableHead>{ti("advertisingSpend")}</TableHead>
                      <TableHead>{ti("linkedOrders")}</TableHead>
                      <TableHead>{ti("deliveredOrders")}</TableHead>
                      <TableHead>{ti("spendPerDeliveredOrder")}</TableHead>
                      <TableHead>{ti("netProfitAfterAdvertising")}</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {visibleRows.map((row) => {
                      const netProfit = metricNumber(
                        readMetric(
                          row.performance,
                          "netProfitAfterAdvertising",
                        ),
                      );

                      return (
                        <TableRow key={row.id}>
                          <TableCell>
                            <Link
                              href={`/advertising/${row.id}`}
                              className="font-medium text-primary hover:underline"
                            >
                              {row.adName || row.externalAdId || ti("adRecord")}
                            </Link>

                            <p className="text-xs text-muted-foreground">
                              {ti("adDetailsTitle", {
                                id: formatNumber(row.id, locale),
                              })}
                            </p>
                          </TableCell>

                          <TableCell>{spendCell(row)}</TableCell>

                          <TableCell>
                            {metricCell(row, "linkedOrders")}
                          </TableCell>

                          <TableCell>
                            {displayMetric(deliveredOrderCount(row), locale)}
                          </TableCell>

                          <TableCell>{costPerDeliveredCell(row)}</TableCell>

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

              {/* Mobile layout */}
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
                              {row.adName || row.externalAdId || ti("adRecord")}
                            </Link>

                            <p className="text-xs text-muted-foreground">
                              {ti("adDetailsTitle", {
                                id: formatNumber(row.id, locale),
                              })}
                            </p>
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
                            <p className="text-xs text-muted-foreground">
                              {ti("advertisingSpend")}
                            </p>

                            <p className="mt-1 font-medium tabular-nums">
                              {spendCell(row)}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-muted-foreground">
                              {ti("linkedOrders")}
                            </p>

                            <p className="mt-1 font-medium tabular-nums">
                              {metricCell(row, "linkedOrders")}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-muted-foreground">
                              {ti("deliveredOrders")}
                            </p>

                            <p className="mt-1 font-medium tabular-nums">
                              {displayMetric(deliveredOrderCount(row), locale)}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-muted-foreground">
                              {ti("spendPerDeliveredOrder")}
                            </p>

                            <p className="mt-1 font-medium tabular-nums">
                              {costPerDeliveredCell(row)}
                            </p>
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

      {/* Windsor sync confirmation */}
      <Dialog open={syncOpen} onOpenChange={setSyncOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{ti("syncAds")}</DialogTitle>
            <DialogDescription>{ti("syncAdsWarning")}</DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <DialogClose
              render={
                <Button variant="outline" disabled={syncMutation.isPending} />
              }
            >
              {tc("cancel")}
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
