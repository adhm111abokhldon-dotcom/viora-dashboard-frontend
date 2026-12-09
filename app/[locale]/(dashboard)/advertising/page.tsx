"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";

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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import JsonDataView from "@/components/JsonDataView";
import PageHeader from "@/components/PageHeader";
import {
  getAds,
  getAdvertisingPerformanceList,
  syncAds,
  type ReportRange,
} from "@/lib/api";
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

  return (
    <div className="space-y-6">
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

      <Card>
        <CardHeader>
          <CardTitle>{ti("adsList")}</CardTitle>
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
                      <td className="p-3">{numberFormat(ad.totalSpend)}</td>
                      <td className="p-3">
                        {numberFormat(ad.windsorAdvertisingSpend)}
                      </td>
                      <td className="p-3">
                        {numberFormat(ad.advertisingSpendCoverage)}
                      </td>
                      <td className="p-3">
                        {numberFormat(ad.deliveredOrdersCount)}
                      </td>
                      <td className="p-3">{numberFormat(ad.ordersProfit)}</td>
                      <td className="p-3">{numberFormat(ad.netProfit)}</td>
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

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{ti("performanceTitle")}</CardTitle>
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
        <CardContent>
          {performanceQuery.isPending ? (
            <div className="h-40 animate-pulse rounded-md bg-muted" />
          ) : performanceQuery.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {te("fetchInsights")}
            </p>
          ) : (
            <JsonDataView
              value={performanceQuery.data}
              emptyLabel={ti("notAvailable")}
            />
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
