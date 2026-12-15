"use client";

import {
  Bar,
  ComposedChart,
  CartesianGrid,
  Legend,
  Line,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatCurrency, formatDate, type AppLocale } from "@/lib/format";

export type AdvertisingTrendPoint = {
  date: string;
  spend: number | null;
  revenue: number | null;
  netProfit: number | null;
};

type Props = {
  data: AdvertisingTrendPoint[];
  locale: AppLocale;
  labels: {
    spend: string;
    revenue: string;
    netProfit: string;
  };
  emptyMessage: string;
};

export default function AdvertisingTrendChart({
  data,
  locale,
  labels,
  emptyMessage,
}: Props) {
  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </p>
    );
  }

  const config = {
    spend: { label: labels.spend, color: "var(--series-spend)" },
    revenue: { label: labels.revenue, color: "var(--series-revenue)" },
    netProfit: { label: labels.netProfit, color: "var(--series-profit)" },
  } satisfies ChartConfig;

  return (
    <ChartContainer config={config} className="h-[320px] w-full aspect-auto">
      <ComposedChart
        style={{ direction: "ltr" }}
        data={data}
        margin={{ top: 8, right: 24, left: 8, bottom: 4 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(value: string) => formatDate(value, locale)}
          tickLine={false}
          tick={{ fill: "var(--muted-foreground)" }}
          axisLine={false}
          minTickGap={24}
        />
        <YAxis
          width={78}
          tickFormatter={(value: number) => formatCurrency(value, locale)}
          tickLine={false}
          tick={{ fill: "var(--muted-foreground)" }}
          axisLine={false}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              labelFormatter={(value) =>
                typeof value === "string" ? formatDate(value, locale) : value
              }
              formatter={(value, name) => {
                const numeric =
                  typeof value === "number" ? value : Number(value);
                const label =
                  name === "spend"
                    ? labels.spend
                    : name === "revenue"
                      ? labels.revenue
                      : labels.netProfit;
                return (
                  <div className="flex items-center justify-between gap-4">
                    <span>{label}</span>
                    <span className="font-mono font-medium tabular-nums">
                      {Number.isFinite(numeric)
                        ? formatCurrency(numeric, locale)
                        : "—"}
                    </span>
                  </div>
                );
              }}
            />
          }
        />
        <Legend content={<ChartLegendContent />} />
        <Bar
          dataKey="spend"
          fill="var(--color-spend)"
          radius={[3, 3, 0, 0]}
          maxBarSize={24}
        />
        <Bar
          dataKey="revenue"
          fill="var(--color-revenue)"
          radius={[3, 3, 0, 0]}
          maxBarSize={24}
        />
        <Line
          dataKey="netProfit"
          type="monotone"
          stroke="var(--color-netProfit)"
          strokeWidth={3}
          dot={false}
          connectNulls={false}
        />
      </ComposedChart>
    </ChartContainer>
  );
}
