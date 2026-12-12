"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Line, LineChart, CartesianGrid, XAxis, YAxis } from "recharts";

import ErrorState from "@/components/ErrorState";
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
import type { getSalesByDayReport } from "@/lib/api";
import { parseDateKey } from "@/lib/date-range";
import { formatCurrency } from "@/lib/format";
import { toMetric } from "@/lib/metrics";
import { cn } from "@/lib/utils";

type SalesData = Awaited<ReturnType<typeof getSalesByDayReport>>;

interface SalesChartProps {
  data: SalesData | undefined;
  isPending: boolean;
  isError: boolean;
  dimmed?: boolean;
  onRetry: () => void;
}

export function SalesChart({
  data,
  isPending,
  isError,
  dimmed = false,
  onRetry,
}: SalesChartProps) {
  const t = useTranslations("dashboard");
  const te = useTranslations("errors");
  const locale = useLocale();
  const isRtl = locale === "ar";

  const chartData = useMemo(
    () =>
      (data ?? []).map((point) => ({
        date: point.date,
        sales: toMetric(point.sales) ?? null,
      })),
    [data],
  );

  const tickFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }),
    [locale],
  );
  const fullFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    [locale],
  );

  const chartConfig = {
    sales: { label: t("chartSales"), color: "var(--series-revenue)" },
  } satisfies ChartConfig;

  return (
    <Card
      className={cn("transition-colors", dimmed && "bg-muted")}
    >
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2 text-lg font-semibold">
          <span className="h-1 w-6 rounded-full bg-series-revenue" aria-hidden />
          {t("salesOverview")}
        </CardTitle>
        <CardDescription>{t("salesOverviewDescription")}</CardDescription>
      </CardHeader>

      <CardContent className="px-3 pb-2 sm:px-6">
        {isPending ? (
          <div className="h-72 animate-pulse rounded-md bg-muted" />
        ) : isError ? (
          <ErrorState description={te("fetchDashboard")} onRetry={onRetry} />
        ) : chartData.length === 0 ? (
          <div className="flex h-48 items-center justify-center text-center text-sm text-muted-foreground">
            {t("noSales")}
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-72 w-full">
            <LineChart data={chartData} margin={{ left: 4, right: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />

              <XAxis
                dataKey="date"
                reversed={isRtl}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                minTickGap={24}
                tickFormatter={(value: string) =>
                  tickFormat.format(parseDateKey(value))
                }
              />

              <YAxis
                orientation={isRtl ? "right" : "left"}
                axisLine={false}
                tickLine={false}
                width={64}
                tickFormatter={(value: number) =>
                  formatCurrency(value, locale, {
                    notation: "compact",
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 1,
                  })
                }
              />

              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(value) =>
                      fullFormat.format(parseDateKey(String(value)))
                    }
                    formatter={(value) => (
                      <span className="font-semibold text-series-revenue tabular-nums">
                        {formatCurrency(Number(value), locale)}
                      </span>
                    )}
                  />
                }
              />

              <Line
                type="monotone"
                dataKey="sales"
                stroke="var(--color-sales)"
                dot={{ r: 3, fill: "var(--color-sales)" }}
                strokeWidth={3}
              />
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
