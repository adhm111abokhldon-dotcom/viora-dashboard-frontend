"use client";

import { useLocale, useTranslations } from "next-intl";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { ORDER_STATUS_COLOR, ORDER_STATUSES, type OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/utils";

interface OrderStatusBreakdownProps {
  counts: Record<OrderStatus, number | undefined>;
  isLoading: boolean;
  dimmed?: boolean;
}

export function OrderStatusBreakdown({ counts, isLoading, dimmed = false }: OrderStatusBreakdownProps) {
  const t = useTranslations("dashboard");
  const tStatus = useTranslations("status");
  const locale = useLocale();

  const { pending, delivered, cancelled } = counts;
  const total = pending === undefined || delivered === undefined || cancelled === undefined
    ? undefined
    : pending + delivered + cancelled;

  return (
    <Card className={cn("h-full shadow-none transition-opacity", dimmed && "opacity-60")}>
      <CardHeader className="border-b">
        <CardTitle className="text-base font-semibold">{t("orderStatus")}</CardTitle>
        <CardDescription>{t("orderStatusDescription")}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6 p-5">
        {ORDER_STATUSES.map((status:OrderStatus) => {
          const value = counts[status];
          const share = total && value !== undefined ? value / total : undefined;

          return (
            <div key={status} className="space-y-2">
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="flex items-center gap-2">
                  <span className={cn("size-2.5 rounded-sm", ORDER_STATUS_COLOR[status])} aria-hidden />
                  {tStatus(status)}
                </span>

                {isLoading ? (
                  <span className="h-4 w-14 animate-pulse rounded bg-muted" />
                ) : (
                  <span className="font-semibold tabular-nums">
                    {value === undefined ? "—" : formatNumber(value, locale)}
                    <span className="ms-1 font-normal text-muted-foreground">
                      {share !== undefined && "(" + formatNumber(share, locale, { style: "percent", maximumFractionDigits: 0 }) + ")"}
                    </span>
                  </span>
                )}
              </div>

              <div className="h-2 overflow-hidden rounded-sm bg-muted">
                <div
                  className={cn(
                    "h-full transition-[width] duration-500 ease-out motion-reduce:transition-none",
                    ORDER_STATUS_COLOR[status],
                  )}
                  style={{ width: `${(share ?? 0) * 100}%` }}
                />
              </div>
            </div>
          );
        })}

        <div className="flex items-center justify-between border-t pt-4 text-sm">
          <span className="text-muted-foreground">{t("totalOrders")}</span>
          <span className="font-bold tabular-nums">
            {isLoading || total === undefined ? "—" : formatNumber(total, locale)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}