"use client";

import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { DollarSign } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import StatusBadge from "@/components/StatusBadge";
import { getOrder } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";

export default function OrderDetailPage() {
  const { id: idParam } = useParams<{ id: string }>();
  const id = Number(idParam);
  const locale = useLocale();
  const ti = useTranslations("integration");
  const te = useTranslations("errors");

  const query = useQuery({
    queryKey: ["order", id],
    queryFn: () => getOrder(id),
    enabled: Number.isInteger(id) && id > 0,
  });

  if (!Number.isInteger(id) || id < 1) {
    return <ErrorState description={ti("invalidOrderId")} />;
  }
  if (query.isPending) {
    return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  }
  if (query.isError) {
    return (
      <ErrorState
        description={te("fetchOrder")}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const order = query.data;
  const numberFormat = (value: number) => formatNumber(value, locale as "en" | "ar");
  const orderTotal =
    order.items.reduce(
      (total, item) =>
        total + item.quantity * Number(item.unitSalePrice),
      0,
    ) + Number(order.deliveryCharged);

  return (
    <div className="mx-auto w-full max-w-400 space-y-7">
      <PageHeader
        title={ti("orderDetailTitle", { number: order.orderNumber ?? `ORD-${order.id}` })}
        description={`${ti("orderId")}: ${order.orderId}`}
        actions={
          <>
            <Button variant="outline" render={<Link href="/orders" />}>
              {ti("backToOrders")}
            </Button>
            {order.status === "pending" && (
              <Button render={<Link href={`/orders/${order.id}/edit`} />}>
                {ti("editOrder")}
              </Button>
            )}
          </>
        }
      />
      <StatCard
        label={ti("orderTotal")}
        value={formatCurrency(orderTotal, locale as "en" | "ar")}
        icon={DollarSign}
        tone="primary"
      />
      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">{ti("orderDetails")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label={ti("customerName")} value={order.customerName} />
          <Detail label={ti("phone")} value={order.phone} />
          <Detail label={ti("address")} value={order.address} />
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{ti("status")}</p>
            <StatusBadge status={order.status} />
          </div>
          <Detail
            label={ti("payment")}
            value={order.isPaymentReceived ? ti("received") : ti("notReceived")}
          />
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{ti("adRecord")}</p>
            {(order.ad?.id ?? order.adId) ? (
              <div>
                <Link
                  href={`/advertising/${order.ad?.id ?? order.adId}`}
                  className="font-medium text-primary hover:underline"
                >
                  {order.ad?.adName ?? order.ad?.externalAdId ?? ti("adRecord")}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {ti("adDetailsTitle", { id: numberFormat(order.ad?.id ?? order.adId ?? 0) })}
                </p>
              </div>
            ) : (
              <p className="font-medium">—</p>
            )}
          </div>
          <Detail
            label={ti("deliveryCharged")}
            value={formatCurrency(Number(order.deliveryCharged), locale as "en" | "ar")}
          />
          <Detail
            label={ti("deliveryCost")}
            value={formatCurrency(Number(order.deliveryCost), locale as "en" | "ar")}
          />
          <Detail
            label={ti("createdAt")}
            value={new Intl.DateTimeFormat(locale, {
              dateStyle: "medium",
              timeStyle: "short",
              numberingSystem: "latn",
            }).format(new Date(order.createdAt))}
          />
          {order.deliveredAt && (
            <Detail
              label={ti("deliveredAt")}
              value={new Intl.DateTimeFormat(locale, {
                dateStyle: "medium",
                timeStyle: "short",
                numberingSystem: "latn",
              }).format(new Date(order.deliveredAt))}
            />
          )}
        </CardContent>
      </Card>
      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">{ti("orderItems")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {order.items.map((item, index) => (
            <div
              key={item.id ?? `${item.productId}-${index}`}
              className="grid gap-3 rounded-md border p-4 sm:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]"
            >
              <div className="font-medium">
                {item.productName ?? item.product?.name ?? ti("productNameUnavailable")}
              </div>
              <Detail label={ti("quantity")} value={numberFormat(item.quantity)} />
              <Detail
                label={ti("unitSalePrice")}
                value={formatCurrency(Number(item.unitSalePrice), locale as "en" | "ar")}
              />
              <Detail
                label={ti("unitCost")}
                value={formatCurrency(Number(item.unitCost), locale as "en" | "ar")}
              />
              <Detail
                label={ti("lineTotal")}
                value={formatCurrency(item.quantity * Number(item.unitSalePrice), locale as "en" | "ar")}
              />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
