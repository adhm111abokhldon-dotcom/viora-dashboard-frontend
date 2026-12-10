"use client";

import { useLocale, useTranslations } from "next-intl";
import type { UseQueryResult } from "@tanstack/react-query";
import { ShoppingBag } from "lucide-react";

import ErrorState from "@/components/ErrorState";
import OrderActions from "@/components/OrderActions";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useOrderStatusMutation } from "@/hooks/use-order-status-mutation";
import { Link } from "@/i18n/navigation";
import type { getOrders } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";

type OrdersResult = Awaited<ReturnType<typeof getOrders>>;

export function RecentOrders({ query }: { query: UseQueryResult<OrdersResult> }) {
  const t = useTranslations("dashboard");
  const te = useTranslations("errors");
  const locale = useLocale();
  const mutation = useOrderStatusMutation();

  // Only the row being updated shows as busy, not the whole table.
  const updatingId = mutation.isPending ? mutation.variables?.id : undefined;

  return (
    <Card className="h-full shadow-none">
      <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold">{t("recentOrders")}</CardTitle>
          <CardDescription className="mt-1">{t("recentOrdersDescription")}</CardDescription>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/orders" />}>
          {t("viewAll")}
        </Button>
      </CardHeader>

      <CardContent className="p-0">
        {query.isPending ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="h-10 animate-pulse rounded-md bg-muted" />
            ))}
          </div>
        ) : query.isError ? (
          <div className="p-5">
            <ErrorState description={te("fetchOrders")} onRetry={() => void query.refetch()} />
          </div>
        ) : query.data.data.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
            <ShoppingBag className="size-8 text-muted-foreground" aria-hidden />
            <p className="text-sm font-medium">{t("empty")}</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t("tableOrder")}</TableHead>
                <TableHead>{t("tableCustomer")}</TableHead>
                <TableHead className="hidden sm:table-cell">{t("tableItems")}</TableHead>
                <TableHead>{t("tableStatus")}</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>

            <TableBody>
              {query.data.data.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-semibold tabular-nums">
                    <Link href={`/orders/${order.id}`} className="hover:underline">
                      #{order.orderNumber ?? `ORD-${order.id}`}
                    </Link>
                    <div className="text-xs font-normal text-muted-foreground">
                      {formatDate(order.createdAt, locale)}
                    </div>
                  </TableCell>

                  <TableCell className="font-medium">{order.customerName}</TableCell>

                  <TableCell className="hidden sm:table-cell">
                    {formatNumber(
                      order.items.reduce((sum, item) => sum + item.quantity, 0),
                      locale,
                    )}
                  </TableCell>

                  <TableCell>
                    <StatusBadge status={order.status} />
                  </TableCell>

                  <TableCell>
                    <OrderActions
                      order={order}
                      isUpdating={updatingId === order.id}
                      onDeliver={(id) => mutation.mutate({ id, action: "deliver" })}
                      onCancel={(id) => mutation.mutate({ id, action: "cancel" })}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}