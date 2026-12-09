"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import JsonDataView from "@/components/JsonDataView";
import PageHeader from "@/components/PageHeader";
import {
  getAds,
  getAdPerformanceReport,
  getDeliveryReport,
  getProductPerformanceReport,
  getSalesByDayReport,
  getSummaryReport,
  getTopProductsReport,
  type DateRange,
  type JsonValue,
  type ReportRange,
} from "@/lib/api";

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

export default function ReportsPage() {
  const t = useTranslations("reports");
  const ti = useTranslations("integration");
  const [range, setRange] = useState<ReportRange>("last-7-days");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [adId, setAdId] = useState("");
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
    queryFn: () =>
      getProductPerformanceReport({ ...dateRange, limit: 10 }),
    enabled,
  });
  const salesByDayQuery = useQuery({
    queryKey: ["reports", "sales-by-day", dateRange],
    queryFn: () => getSalesByDayReport(dateRange),
    enabled,
  });
  const adsQuery = useQuery({
    queryKey: ["ads"],
    queryFn: getAds,
  });
  const adPerformanceQuery = useQuery({
    queryKey: ["reports", "ad-performance", adId, dateRange],
    queryFn: () => getAdPerformanceReport(Number(adId), dateRange),
    enabled: enabled && Boolean(adId),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button render={<Link href="/orders/add-order" />}>
            {t("newOrder")}
          </Button>
        }
      />

      <Card>
        <CardContent className="grid gap-4 pt-6 sm:grid-cols-3">
          <label className="space-y-2 text-sm font-medium">
            <span>{ti("dateRange")}</span>
            <select
              className="h-9 w-full rounded-md border border-input bg-background px-3"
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
          {range === "custom" && (
            <>
              <label className="space-y-2 text-sm font-medium">
                <span>{ti("from")}</span>
                <Input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                />
              </label>
              <label className="space-y-2 text-sm font-medium">
                <span>{ti("to")}</span>
                <Input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                />
              </label>
            </>
          )}
        </CardContent>
      </Card>

      {!enabled && (
        <p role="status" className="text-sm text-muted-foreground">
          {ti("chooseCustomDates")}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <ReportSection
          title={ti("businessSummary")}
          query={summaryQuery}
          unavailable={ti("notAvailable")}
        />
        <ReportSection
          title={ti("deliveryMetrics")}
          query={deliveryQuery}
          unavailable={ti("notAvailable")}
        />
        <ReportSection
          title={t("topProducts")}
          query={topProductsQuery}
          unavailable={ti("notAvailable")}
        />
        <ReportSection
          title={ti("productPerformance")}
          query={productPerformanceQuery}
          unavailable={ti("notAvailable")}
        />
        <ReportSection
          title={ti("salesByDay")}
          query={salesByDayQuery}
          unavailable={ti("notAvailable")}
        />
        <Card>
          <CardHeader>
            <CardTitle>{ti("adPerformance")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("selectAd")}</span>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3"
                value={adId}
                onChange={(event) => setAdId(event.target.value)}
                disabled={adsQuery.isPending || adsQuery.isError}
              >
                <option value="">{ti("selectAdPlaceholder")}</option>
                {adsQuery.data?.map((ad) => (
                  <option key={ad.id} value={ad.id}>#{ad.id}</option>
                ))}
              </select>
            </label>
            {adsQuery.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {ti("adsLoadError")}
              </p>
            ) : (
              <QueryResult
                query={adPerformanceQuery}
                unavailable={ti("selectAdPlaceholder")}
                errorMessage={ti("notAvailable")}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ReportSection({
  title,
  query,
  unavailable,
}: {
  title: string;
  query: UseQueryResult<JsonValue, Error>;
  unavailable: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <QueryResult
          query={query}
          unavailable={unavailable}
          errorMessage={unavailable}
        />
      </CardContent>
    </Card>
  );
}

function QueryResult({
  query,
  unavailable,
  errorMessage,
}: {
  query: UseQueryResult<JsonValue, Error>;
  unavailable: string;
  errorMessage: string;
}) {
  if (query.isPending) {
    return <div className="h-24 animate-pulse rounded-md bg-muted" />;
  }
  if (query.isError) {
    return <p role="alert" className="text-sm text-destructive">{errorMessage}</p>;
  }
  return (
    <JsonDataView
      value={query.data}
      emptyLabel={unavailable}
    />
  );
}
