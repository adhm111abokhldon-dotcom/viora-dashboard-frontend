"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import ErrorState from "@/components/ErrorState";
import JsonDataView from "@/components/JsonDataView";
import PageHeader from "@/components/PageHeader";
import { getAd, getAdvertisingPerformance, type DateRange, type ReportRange } from "@/lib/api";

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

export default function AdPerformancePage() {
  const { id: idParam } = useParams<{ id: string }>();
  const id = Number(idParam);
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const [range, setRange] = useState<ReportRange>("last-7-days");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const enabled = range !== "custom" || Boolean(from && to);
  const dateRange: DateRange = {
    range,
    ...(range === "custom" && from && to ? { from, to } : {}),
  };

  const adQuery = useQuery({
    queryKey: ["ad", id],
    queryFn: () => getAd(id),
    enabled: Number.isInteger(id) && id > 0,
  });
  const performanceQuery = useQuery({
    queryKey: ["advertisingPerformance", id, dateRange],
    queryFn: () => getAdvertisingPerformance(id, dateRange),
    enabled: Number.isInteger(id) && id > 0 && enabled,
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={ti("adDetailsTitle", { id })}
        description={adQuery.data.externalAdId ?? ""}
        actions={
          <Button variant="outline" render={<Link href="/advertising" />}>
            {ti("backToAdvertising")}
          </Button>
        }
      />
      <Card>
        <CardHeader><CardTitle>{ti("adRecord")}</CardTitle></CardHeader>
        <CardContent>
          <JsonDataView
            value={adQuery.data}
            emptyLabel={ti("notAvailable")}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>{ti("performanceTitle")}</CardTitle>
          <label className="space-y-1.5 text-sm font-medium">
            <span>{ti("dateRange")}</span>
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
        </CardHeader>
        {range === "custom" && (
          <CardContent className="grid gap-3 pt-0 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("from")}</span>
              <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("to")}</span>
              <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
          </CardContent>
        )}
        <CardContent>
          {!enabled ? (
            <p className="text-sm text-muted-foreground">{ti("chooseCustomDates")}</p>
          ) : performanceQuery.isPending ? (
            <div className="h-40 animate-pulse rounded-md bg-muted" />
          ) : performanceQuery.isError ? (
            <p role="alert" className="text-sm text-destructive">{te("fetchInsights")}</p>
          ) : (
            <JsonDataView
              value={performanceQuery.data}
              emptyLabel={ti("notAvailable")}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
