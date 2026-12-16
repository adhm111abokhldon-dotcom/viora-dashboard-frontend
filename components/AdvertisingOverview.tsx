"use client";

import { useEffect, useMemo, useState } from "react";
import { useReportRange } from "@/hooks/use-report-range";
import { PeriodControl } from "@/components/PeriodControl";
import { FilterSelect } from "@/components/FilterSelect";
import { AdStatus } from "@/components/AdStatus";
import { Pagination } from "@/components/ui/Pagination";
import { RowNumber } from "@/components/ui/RowNumber";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Megaphone,
  PackageCheck,
  Receipt,
  RefreshCw,
  Search,
} from "lucide-react";

import StatCard, {
  ProfitCard,
  metricStrip,
  profitClass,
} from "@/components/StatCard";
import { formatProfit } from "@/lib/format";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  getAdsPage,
  getAdvertisingPerformanceList,
  getSalesByDayReport,
  syncAds,
  type Ad,
  type JsonValue,
} from "@/lib/api";
import { formatCurrency, formatNumber, type AppLocale } from "@/lib/format";
import { useAppToast } from "@/lib/toast";

type JsonRecord = Record<string, JsonValue>;
type SortKey = "newest" | "spend" | "costPerDelivered" | "netProfit";

type AdRow = Ad & {
  chronologicalIndex: number;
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

  return summary?.[key] ?? record?.[key];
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

  const names = new Map(ads?.map((ad) => [ad.id, ad]));

  for (const [chronologicalIndex, entry] of (performance ?? []).entries()) {
    const id = readAdId(entry);

    if (id === undefined) {
      continue;
    }

    const row: AdRow = { ...names.get(id), id, chronologicalIndex };
    row.performance = entry;

    const record = asRecord(entry);
    const ad = asRecord(record?.ad);

    const campaign = record?.campaignName ?? ad?.campaignName;
    if (typeof campaign === "string") row.campaignName = campaign;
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
  return metricNumber(readMetric(row.performance, "costPerDeliveredOrder"));
}

export default function AdvertisingOverview() {
  const ui = useTranslations("analysisUI");
  const op = useTranslations("operations");
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const tc = useTranslations("common");

  const locale = useLocale() as AppLocale;
  const queryClient = useQueryClient();
  const toast = useAppToast();

  const [page, setPage] = useState(1);
  const range = useReportRange("last-7-days", () => setPage(1));
  const dateRange = range.apiRange ?? {};
  const enabled = Boolean(range.apiRange);
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const limit = 20;

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);
  const [sortKey, setSortKey] = useState<SortKey>("newest");
  const [syncOpen, setSyncOpen] = useState(false);

  const [campaignsView, setCampaignsView] = useState(false);
  const [campaignName, setCampaignName] = useState("");
  const filters = {
    campaignName: campaignName || undefined,
    search: search || undefined,
    status: status === "all" ? undefined : status,
  };
  const performanceFilters = {
    ...dateRange,
    ...filters,
    adsPage: page,
    adsLimit: limit,
    limit: 1, // Linked orders are paginated separately on the detail page.
  };
  const adsQuery = useQuery({
    queryKey: ["ads", page, limit, filters],
    queryFn: () => getAdsPage(page, limit, filters),
    staleTime: 30_000,
  });

  const performanceQuery = useQuery({
    queryKey: ["advertisingPerformance", "overview", performanceFilters],
    queryFn: () => getAdvertisingPerformanceList(performanceFilters),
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
        queryClient.invalidateQueries({ queryKey: ["ad"] }),
      ]);
    },

    onError: (error) => toast.error(error, "syncWindsor"),
  });

  const adRows = useMemo(
    () => buildAdRows(adsQuery.data?.data, performanceQuery.data?.data),
    [adsQuery.data, performanceQuery.data],
  );

  const visibleRows = useMemo(() => {
    if (sortKey === "newest") return adRows;
    const filtered = [...adRows];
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
  }, [adRows, sortKey]);
  const meta = performanceQuery.data?.meta;

  const summary = performanceQuery.data?.summary;

  const money = (value: JsonValue | undefined) =>
    displayMetric(value, locale, true);

  const count = (value: JsonValue | undefined) => displayMetric(value, locale);

  const campaigns = performanceQuery.data?.campaigns;
  const summaryCostPerDeliveredOrder = money(summary?.costPerDeliveredOrder);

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
      label: ui("spend"),
      icon: Megaphone,
      tone: "spend",
      value: money(summary?.advertisingSpend),
    },
    {
      label: ui("delivered"),
      icon: PackageCheck,
      tone: "neutral",
      value: count(summary?.deliveredOrders),
    },
    {
      label: ui("cost"),
      icon: Receipt,
      tone: "spend",
      value: summaryCostPerDeliveredOrder,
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
    <div className="mx-auto w-full max-w-400 space-y-4">
      <PageHeader
        title={ti("adsTitle")}
        compact
        actions={
          <Button variant="outline" onClick={() => setSyncOpen(true)}>
            <RefreshCw className="size-4" />
            {ti("syncAds")}
          </Button>
        }
      />

      {syncedAt && (
        <p className="text-xs text-muted-foreground">
          {ti("lastSuccessfulSync", { date: syncedAt })}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3">
        <div className="flex items-center gap-2">
          <Button
            variant={!campaignsView ? "default" : "outline"}
            aria-pressed={!campaignsView}
            onClick={() => setCampaignsView(false)}
          >
            {op("ads")}
          </Button>
          <Button
            variant={campaignsView ? "default" : "outline"}
            aria-pressed={campaignsView}
            disabled={!campaigns}
            onClick={() => setCampaignsView(true)}
          >
            {op("campaigns")}
          </Button>
        </div>
        <PeriodControl range={range} />
        <FilterSelect<typeof status>
          inline
          label={ti("status")}
          value={status}
          options={[
            { value: "all", label: ti("all") },
            { value: "active", label: ti("activeAds") },
            { value: "inactive", label: ti("inactiveAds") },
          ]}
          onChange={(v: typeof status) => {
            setStatus(v);
            setPage(1);
          }}
        />
        {!campaignsView && (
          <FilterSelect<SortKey>
            label={ui("sort")}
            inline
            value={sortKey}
            onChange={setSortKey}
            options={[
              { value: "newest", label: ti("sortByNewest") },
              { value: "netProfit", label: ti("sortByNetProfit") },
              { value: "spend", label: ti("sortBySpend") },
              {
                value: "costPerDelivered",
                label: ti("sortByCostPerDelivered"),
              },
            ]}
          />
        )}
        {campaignName && (
          <Button
            variant="outline"
            className="max-w-full"
            onClick={() => {
              setCampaignName("");
              setPage(1);
            }}
          >
            <span className="truncate">{campaignName}</span> ×
          </Button>
        )}
        <label className="relative w-full sm:ms-auto sm:w-auto sm:min-w-52 sm:flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder={ti("searchAds")}
            aria-label={ti("searchAds")}
            className="ps-9"
          />
        </label>
      </div>
      <div>
        {!enabled ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {ti("chooseCustomDates")}
          </p>
        ) : performanceQuery.isError &&
          !performanceQuery.data ? null : performanceQuery.isPending ||
          !performanceQuery.data ? (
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
            <h2
              id="ads-headline-metrics"
              className="mb-2 text-sm font-semibold"
            >
              {ui("matched")}
            </h2>

            <div className={metricStrip}>
              <ProfitCard
                compact
                lead
                label={ui("profit")}
                amount={metricNumber(summary?.netProfitAfterAdvertising)}
              />
              {primaryMetrics.map((metric) => (
                <StatCard compact key={metric.label} {...metric} />
              ))}
            </div>
          </section>
        )}
      </div>

      {campaignsView && campaigns ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {op("matched")} · {formatNumber(campaigns.length, locale)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 divide-y">
              {campaigns.map((group) => (
                <div
                  key={JSON.stringify([group.campaignId, group.campaignName])}
                  className="grid items-center gap-3 py-3 md:grid-cols-[minmax(0,1fr)_3fr]"
                >
                  <div className="min-w-0">
                    {group.campaignName ? (
                      <button
                        className="cursor-pointer text-start font-semibold text-primary underline-offset-4 hover:underline focus-visible:ring-2 wrap-anywhere"
                        title={op("campaignFilter")}
                        onClick={() => {
                          setCampaignName(group.campaignName ?? "");
                          setPage(1);
                          setCampaignsView(false);
                        }}
                      >
                        {group.campaignName}
                      </button>
                    ) : (
                      op("noCampaign")
                    )}
                    <p className="text-xs text-muted-foreground">
                      {op("ads")} · {formatNumber(group.adCount, locale)}
                    </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-3 text-xs lg:grid-cols-4">
                    <div>
                      <dt className="text-muted-foreground">{ui("spend")}</dt>
                      <dd className="mt-1 text-sm font-semibold">
                        {money(group.advertisingSpend)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">
                        {ui("delivered")}
                      </dt>
                      <dd className="mt-1 text-sm font-semibold">
                        {count(group.deliveredOrders)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">{ui("cost")}</dt>
                      <dd className="mt-1 text-sm font-semibold">
                        {money(group.costPerDeliveredOrder)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">{op("profit")}</dt>
                      <dd className="mt-1 text-sm">
                        <bdi
                          dir="ltr"
                          className={profitClass(
                            metricNumber(group.netProfitAfterAdvertising),
                          )}
                        >
                          {formatProfit(
                            metricNumber(group.netProfitAfterAdvertising),
                            locale,
                          )}
                        </bdi>
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
              {!campaigns.length && <p className="py-4">{ti("noAdsMatch")}</p>}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="shadow-none">
          <CardContent className="space-y-4">
            {adsQuery.isError ? (
              <ErrorState
                description={te("fetchAdvertising")}
                onRetry={() => void adsQuery.refetch()}
              />
            ) : adsQuery.isPending ||
              (performanceQuery.isPending && !performanceQuery.data) ? (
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
                  <p
                    role="status"
                    className="mb-3 text-xs text-muted-foreground"
                  >
                    {tc("loading")}
                  </p>
                )}

                <div className="hidden overflow-x-auto md:block">
                  <Table className="table-fixed tabular-nums [&_th]:whitespace-normal [&_th]:py-3 [&_th:nth-child(n+3)]:text-end [&_td:nth-child(n+3)]:text-end [&_td]:py-4">
                    <TableHeader>
                      <TableRow className="hover:bg-text-sidebar-accent-foreground">
                        <TableHead className="w-16">#</TableHead>
                        <TableHead className="w-[31%]">{ui("ads")}</TableHead>
                        <TableHead>{ui("spend")}</TableHead>
                        <TableHead>{ti("linkedOrders")}</TableHead>
                        <TableHead>{ui("delivered")}</TableHead>
                        <TableHead>{ui("cost")}</TableHead>
                        <TableHead>{ui("profit")}</TableHead>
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
                              <RowNumber meta={meta} index={row.chronologicalIndex} />
                            </TableCell>
                            <TableCell className="whitespace-normal">
                              <Link
                                href={`/advertising/${row.id}`}
                                className="me-2 whitespace-normal wrap-anywhere font-semibold text-primary hover:underline"
                              >
                                {row.adName ||
                                  row.externalAdId ||
                                  ti("adRecord")}
                              </Link>
                              <AdStatus ad={row} />

                              <p className="text-xs text-muted-foreground whitespace-normal wrap-anywhere">
                                {row.campaignName ||
                                  ti("adDetailsTitle", {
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

                            <TableCell className={profitClass(netProfit)}>
                              <bdi dir="ltr">
                                {formatProfit(netProfit, locale)}
                              </bdi>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile layout */}
                <div className="space-y-2 md:hidden">
                {visibleRows.map((row) => {
                    const netProfit = metricNumber(
                      readMetric(row.performance, "netProfitAfterAdvertising"),
                    );

                    return (
                      <Card key={row.id} className="py-0">
                        <CardContent className="space-y-3 p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <RowNumber meta={meta} index={row.chronologicalIndex} />{" "}
                              <Link
                                href={`/advertising/${row.id}`}
                                className="me-2 font-semibold text-primary hover:underline wrap-anywhere"
                              >
                                {row.adName ||
                                  row.externalAdId ||
                                  ti("adRecord")}
                              </Link>
                              <AdStatus ad={row} />

                              <p className="text-xs text-muted-foreground whitespace-normal wrap-anywhere">
                                {row.campaignName ||
                                  ti("adDetailsTitle", {
                                    id: formatNumber(row.id, locale),
                                  })}
                              </p>
                            </div>

                            <span className={profitClass(netProfit)}>
                              <bdi dir="ltr">
                                {formatProfit(netProfit, locale)}
                              </bdi>
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 border-t pt-3 text-sm">
                            <div>
                              <p className="text-xs text-muted-foreground">
                                {ui("spend")}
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
                                {ui("delivered")}
                              </p>

                              <p className="mt-1 font-medium tabular-nums">
                                {displayMetric(
                                  deliveredOrderCount(row),
                                  locale,
                                )}
                              </p>
                            </div>

                            <div>
                              <p className="text-xs text-muted-foreground">
                                {ui("cost")}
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
            {meta && meta.totalPages > 1 && (
              <Pagination
                currentPage={meta.page}
                totalPages={meta.totalPages}
                hasPreviousPage={meta.page > 1}
                hasNextPage={meta.page < meta.totalPages}
                onPrevious={() => setPage(meta.page - 1)}
                onNext={() => setPage(meta.page + 1)}
                onFirst={() => setPage(1)}
                onLast={() => setPage(meta.totalPages)}
                isFetching={performanceQuery.isFetching || adsQuery.isFetching}
              />
            )}
          </CardContent>
        </Card>
      )}
      {/* Daily performance chart */}
      <Card className="shadow-none">
        <CardHeader className="space-y-1">
          <CardTitle className="text-base font-semibold">
            {ui("store")}
          </CardTitle>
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
                netProfit: ti("storeProfit"),
              }}
              emptyMessage={ti("noDailyPerformance")}
            />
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
