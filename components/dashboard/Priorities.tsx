"use client";

import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import {
  Boxes,
  ChevronRight,
  Clock3,
  HandCoins,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { getInventory, getSummaryReport } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";
import { toMetric } from "@/lib/metrics";
import { cn } from "@/lib/utils";

export function Priorities({ periodDue }: { periodDue?: number }) {
  const locale = useLocale();
  const desk = useTranslations("salesDesk");
  const te = useTranslations("errors");
  // Queue links have no creation-date filter. Their counts must include older orders.
  const overview = useQuery({
    queryKey: ["reports", "orders-overview"],
    queryFn: () => getSummaryReport({ range: "max" }),
  });
  const inventory = useQuery({
    queryKey: ["inventory"],
    queryFn: getInventory,
  });
  const summary = overview.data?.summary;
  const pending = toMetric(summary?.pendingOrders);
  const due = toMetric(summary?.grossUnreceivedAmount);
  const alerts = inventory.data?.filter(
    (item) => item.stockStatus !== "in_stock",
  ).length;
  const number = (n?: number) =>
    n === undefined ? "—" : formatNumber(n, locale);
  const items = [
    {
      href: "/orders?view=pending",
      label: desk("pending"),
      note: desk("pendingNote"),
      value: number(pending),
      icon: Clock3,
      tile: pending ? "bg-tile-warning" : "bg-tile-spend",
      loading: overview.isPending,
    },
    {
      href: "/orders?view=due",
      label: desk("collect"),
      note: desk("dueNote"),
      value: due === undefined ? "—" : formatCurrency(due, locale),
      icon: HandCoins,
      tile: "bg-tile-revenue",
      loading: overview.isPending,
    },
    {
      href: "/inventory?view=alerts",
      label: desk("stock"),
      note: desk("stockScope"),
      value: number(alerts),
      icon: Boxes,
      tile: "bg-tile-spend",
      loading: inventory.isPending,
    },
  ];
  return (
    <Card className="order-2 min-w-0 gap-0 py-0 lg:row-span-2 lg:col-start-2 lg:row-start-1">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3 lg:p-5">
        <h2 className="text-base font-bold lg:text-lg">{desk("attention")}</h2>
        <span className="text-xs text-muted-foreground">{desk("now")}</span>
      </div>
      <div className="grid flex-1 grid-cols-3 max-lg:divide-x lg:grid-cols-1 lg:divide-y">
        {items.map(
          ({ href, label, note, value, icon: Icon, tile, loading }) => (
            <Link
              key={href}
              href={href}
              className="group flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-3 hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:flex-row lg:justify-start lg:gap-3 lg:px-5"
            >
              <span
                className={cn(
                  "grid shrink-0 place-items-center rounded-lg text-white size-8 lg:size-10",
                  tile,
                )}
              >
                <Icon aria-hidden className="size-4 lg:size-5" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col items-center gap-1 lg:items-start">
                <span className="text-center text-xs font-medium text-muted-foreground lg:text-start lg:text-sm">
                  {label}
                </span>
                <bdi
                  dir="ltr"
                  className="max-w-full text-lg font-bold tabular-nums wrap-anywhere lg:text-2xl"
                >
                  {loading ? "…" : value}
                </bdi>
                <span className="hidden text-xs text-muted-foreground lg:block">
                  {note}
                </span>
              </div>
              <ChevronRight
                className="hidden size-4 text-muted-foreground group-hover:text-primary lg:block rtl:rotate-180"
                aria-hidden
              />
            </Link>
          ),
        )}
      </div>
      {periodDue !== undefined && periodDue !== due && (
        <p className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
          {desk("periodDue")}
          <bdi dir="ltr" className="font-semibold tabular-nums text-foreground">
            {formatCurrency(periodDue, locale)}
          </bdi>
        </p>
      )}
      {(inventory.isError || overview.isError) && (
        <Button
          variant="ghost"
          className="m-2 h-auto whitespace-normal"
          onClick={() => {
            if (inventory.isError) void inventory.refetch();
            if (overview.isError) void overview.refetch();
          }}
        >
          <RefreshCw />
          {overview.isError ? te("fetchReports") : desk("stockError")}
        </Button>
      )}
    </Card>
  );
}
