"use client";

import { useLocale, useTranslations } from "next-intl";
import type { UseQueryResult } from "@tanstack/react-query";
import { ShoppingBag } from "lucide-react";

import ErrorState from "@/components/ErrorState";
import { ProductThumbnail, orderImages } from "@/components/ProductThumbnail";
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
import { Link } from "@/i18n/navigation";
import type { getOrders } from "@/lib/api";
import { formatDate, formatCurrency } from "@/lib/format";

type OrdersResult = Awaited<ReturnType<typeof getOrders>>;

export function RecentOrders({
  query,
}: {
  query: UseQueryResult<OrdersResult>;
}) {
  const t = useTranslations("dashboard");
  const orders = useTranslations("orders");
  const te = useTranslations("errors");
  const locale = useLocale();
  return (
    <Card className="h-full shadow-none">
      <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-lg font-semibold">
            {t("recentOrders")}
          </CardTitle>
          <CardDescription className="mt-1">
            {t("recentOrdersDescription")}
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/orders" />}>
          {t("viewAll")}
        </Button>
      </CardHeader>

      <CardContent className="p-0">
        {query.isPending ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="h-10 animate-pulse rounded-md bg-muted"
              />
            ))}
          </div>
        ) : query.isError ? (
          <div className="p-5">
            <ErrorState
              description={te("fetchOrders")}
              onRetry={() => void query.refetch()}
            />
          </div>
        ) : query.data.data.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
            <ShoppingBag className="size-8 text-muted-foreground" aria-hidden />
            <p className="text-sm font-medium">{t("empty")}</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-text-sidebar-accent-foreground">
                <TableHead>{t("tableOrder")}</TableHead>
                <TableHead>{t("tableCustomer")}</TableHead>
                <TableHead className="hidden sm:table-cell">
                  {orders("total")}
                </TableHead>
                <TableHead>{t("tableStatus")}</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {query.data.data.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-semibold tabular-nums">
                    <Link
                      href={`/orders/${order.id}`}
                      className="flex items-center gap-2 hover:underline"
                    >
                      <ProductThumbnail
                        urls={order.items.flatMap(orderImages)}
                        className="size-9"
                      />
                      #{order.orderNumber ?? `ORD-${order.id}`}
                    </Link>
                    <div className="text-xs font-normal text-muted-foreground">
                      {formatDate(order.createdAt, locale)}
                    </div>
                  </TableCell>

                  <TableCell className="max-w-28 truncate font-medium">
                    {order.customerName}
                  </TableCell>

                  <TableCell className="hidden sm:table-cell">
                    {formatCurrency(Number(order.totalAmount), locale)}
                  </TableCell>

                  <TableCell>
                    <StatusBadge status={order.status} />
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
