"use client";

import { useQuery } from "@tanstack/react-query";
import { Boxes, Package, RefreshCw, Wallet } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getInventorySummary } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";

export default function CatalogSummary() {
  const locale = useLocale();
  const ui = useTranslations("catalogUI");
  const t = useTranslations("products");
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["inventory", "summary"],
    queryFn: getInventorySummary,
  });

  if (isPending)
    return (
      <div
        aria-label={t("loading")}
        className="h-36 animate-pulse rounded-xl bg-muted"
      />
    );
  if (isError || !data || data.stockValue == null) {
    return (
      <Card className="flex-row items-center justify-between px-5">
        <span role="alert">{ui("summaryError")}</span>
        <Button variant="outline" onClick={() => void refetch()}>
          <RefreshCw />
          {ui("retry")}
        </Button>
      </Card>
    );
  }

  const levels = [
    {
      label: ui("healthy"),
      value: data.products - data.lowStock - data.outOfStock,
      color: "bg-emerald-500",
    },
    { label: t("lowStock"), value: data.lowStock, color: "bg-amber-500" },
    { label: t("outOfStock"), value: data.outOfStock, color: "bg-rose-500" },
  ];

  return (
    <Card className="grid grid-cols-2 gap-0 rounded-xl py-0 xl:grid-cols-[1.6fr_0.8fr_0.8fr_2fr]">
      <div className="col-span-2 flex flex-col justify-center gap-1.5 bg-primary/6 p-5 xl:col-span-1">
        <h2 className="flex items-center gap-2 font-semibold">
          <Wallet className="size-4 text-primary" />
          {ui("capital")}
        </h2>
        <bdi
          dir="ltr"
          className="w-fit max-w-full text-3xl font-bold tabular-nums tracking-tight wrap-anywhere"
        >
          {formatCurrency(Number(data.stockValue), locale)}
        </bdi>
        <p className="text-xs leading-5 text-muted-foreground">
          {ui("formula")}
        </p>
      </div>
      {[
        { icon: Package, label: t("totalProducts"), value: data.products },
        { icon: Boxes, label: ui("units"), value: data.units },
      ].map(({ icon: Icon, label, value }) => (
        <div
          key={label}
          className="flex flex-col justify-center gap-2 p-4 even:max-xl:border-e xl:border-e xl:p-5"
        >
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <Icon className="size-4 shrink-0" />
            {label}
          </span>
          <strong className="text-2xl font-semibold tabular-nums">
            {formatNumber(value, locale)}
          </strong>
        </div>
      ))}
      <div className="col-span-2 flex flex-col justify-center gap-3 border-t p-4 xl:col-span-1 xl:border-0 xl:p-5">
        <h2 className="text-sm font-semibold">{ui("stockOverview")}</h2>
        <div
          aria-hidden
          className="flex h-2 overflow-hidden rounded-full bg-muted"
        >
          {levels.map(({ label, value, color }) => (
            <span key={label} className={color} style={{ flexGrow: value }} />
          ))}
        </div>
        <ul className="flex flex-wrap justify-between gap-2 text-xs">
          {levels.map(({ label, value, color }) => (
            <li key={label} className="flex items-center gap-1.5">
              <span className={"size-2 rounded-full " + color} />
              <span className="text-muted-foreground">{label}</span>
              <strong className="tabular-nums">
                {formatNumber(value, locale)}
              </strong>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
