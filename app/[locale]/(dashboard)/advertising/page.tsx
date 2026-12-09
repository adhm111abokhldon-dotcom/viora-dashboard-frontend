"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DollarSign, RefreshCw, ShoppingBag, TrendingUp } from "lucide-react";

import { Link } from "@/i18n/navigation";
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
import ReportDataTable from "@/components/ReportDataTable";
import StatCard from "@/components/StatCard";
import PageHeader from "@/components/PageHeader";
import {
  getAds,
  getAdvertisingPerformanceList,
  syncAds,
  type ReportMetric,
  type ReportRange,
} from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";
import { useAppToast } from "@/lib/toast";

const PERFORMANCE_RANGES: ReportRange[] = [
  "today",
  "yesterday",
  "last-7-days",
  "last-30-days",
  "this-month",
  "last-month",
  "max",
];

function formatMetric(value: number | string | null | undefined, locale: string) {
  if (value === undefined || value === null || value === "") {
    return "—";
  }
  const numeric = Number(value);
  return Number.isFinite(numeric)
    ? new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(numeric)
    : String(value);
}

export default function AdvertisingPage() {
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const toast = useAppToast();
  const [range, setRange] = useState<ReportRange>("last-7-days");
  const [syncOpen, setSyncOpen] = useState(false);

  const adsQuery = useQuery({
    queryKey: ["ads"],
    queryFn: getAds,
  });
  const performanceQuery = useQuery({
    queryKey: ["advertisingPerformance", { range, page: 1, limit: 20 }],
    queryFn: () =>
      getAdvertisingPerformanceList({ range, page: 1, limit: 20 }),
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

  const numberFormat = (value: number | string | null | undefined) =>
    formatMetric(value, locale);
  const moneyFormat = (value: ReportMetric | null | undefined) => {
    const numeric = value === undefined || value === null || value === ""
      ? Number.NaN
      : Number(value);
    return Number.isFinite(numeric)
      ? formatCurrency(numeric, locale as "en" | "ar")
      : "—";
  };

  return (
    <div className="mx-auto w-full max-w-400 space-y-7">
      <PageHeader
        title={ti("adsTitle")}
        description={ti("adsDescription")}
        actions={
          <Button onClick={() => setSyncOpen(true)}>
            <RefreshCw className="size-4" />
            {ti("syncAds")}
          </Button>
        }
      />

      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">{ti("adsList")}</CardTitle>
          <CardDescription>{ti("adsDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          {adsQuery.isPending ? (
            <div className="h-40 animate-pulse rounded-md bg-muted" />
          ) : adsQuery.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {te("fetchAdvertising")}
              <button
                type="button"
                className="ms-2 underline"
                onClick={() => void adsQuery.refetch()}
              >
                {ti("retry")}
              </button>
            </p>
          ) : adsQuery.data.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {ti("noAds")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b text-start text-muted-foreground">
                    <th className="p-3 text-start">{ti("adId")}</th>
                    <th className="p-3 text-start">{ti("totalSpend")}</th>
                    <th className="p-3 text-start">{ti("windsorSpend")}</th>
                    <th className="p-3 text-start">{ti("spendCoverage")}</th>
                    <th className="p-3 text-start">{ti("deliveredOrders")}</th>
                    <th className="p-3 text-start">{ti("ordersProfit")}</th>
                    <th className="p-3 text-start">{ti("netProfit")}</th>
                    <th className="p-3 text-end">{ti("actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {adsQuery.data.map((ad) => (
                    <tr key={ad.id} className="border-b last:border-0">
                      <td className="p-3">
                        <div className="font-medium">#{ad.id}</div>
                        {ad.externalAdId && (
                          <div className="text-xs text-muted-foreground">
                            {ad.externalAdId}
                          </div>
                        )}
                      </td>
                      <td className="p-3">{moneyFormat(ad.totalSpend)}</td>
                      <td className="p-3">
                        {moneyFormat(ad.windsorAdvertisingSpend)}
                      </td>
                      <td className="p-3">
                        {numberFormat(ad.advertisingSpendCoverage)}
                      </td>
                      <td className="p-3">
                        {numberFormat(ad.deliveredOrdersCount)}
                      </td>
                      <td className="p-3">{moneyFormat(ad.ordersProfit)}</td>
                      <td className="p-3">{moneyFormat(ad.netProfit)}</td>
                      <td className="p-3 text-end">
                        <Button
                          size="sm"
                          variant="outline"
                          render={<Link href={`/advertising/${ad.id}`} />}
                        >
                          {ti("viewPerformance")}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-semibold">{ti("performanceTitle")}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {ti("performanceDescription")}
            </p>
          </div>
          <label className="space-y-1.5 text-sm font-medium">
            <span>{ti("dateRange")}</span>
            <select
              className="h-9 min-w-44 rounded-md border border-input bg-background px-3"
              value={range}
              onChange={(event) => setRange(event.target.value as ReportRange)}
            >
              {PERFORMANCE_RANGES.map((option) => (
                <option key={option} value={option}>
                  {ti(`ranges.${option}`)}
                </option>
              ))}
            </select>
          </label>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          {performanceQuery.isPending ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="h-24 animate-pulse rounded-lg border bg-card" />
              ))}
            </div>
          ) : performanceQuery.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {te("fetchInsights")}
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label={ti("deliveredOrders")}
                  value={formatNumber(performanceQuery.data.summary.deliveredOrders, locale as "en" | "ar")}
                  hint={`${formatNumber(performanceQuery.data.summary.linkedOrders, locale as "en" | "ar")} ${ti("linkedOrders").toLowerCase()}`}
                  icon={ShoppingBag}
                  tone="primary"
                />
                <StatCard
                  label={ti("productRevenue")}
                  value={moneyFormat(performanceQuery.data.summary.productRevenue)}
                  icon={DollarSign}
                  tone="primary"
                />
                <StatCard
                  label={ti("profitBeforeAdvertising")}
                  value={moneyFormat(performanceQuery.data.summary.profitBeforeAdvertising)}
                  icon={TrendingUp}
                  tone="success"
                />
                <StatCard
                  label={ti("netProfit")}
                  value={moneyFormat(performanceQuery.data.summary.netProfitAfterAdvertising)}
                  hint={moneyFormat(performanceQuery.data.summary.advertisingSpend)}
                  icon={TrendingUp}
                  tone="success"
                />
              </div>
              <Card className="border shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">{ti("performanceRecords")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ReportDataTable
                    value={performanceQuery.data.data}
                    emptyMessage={ti("noPerformanceRecords")}
                    invalidMessage={te("fetchInsights")}
                    locale={locale as "en" | "ar"}
                  />
                </CardContent>
              </Card>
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
