"use client";

import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { ProductThumbnail, useCachedImages } from "@/components/ProductThumbnail";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import { getOrder } from "@/lib/api";
import { useOrderStatusMutation } from "@/hooks/use-order-status-mutation";
import { formatCurrency, formatNumber } from "@/lib/format";

export default function OrderDetailPage() {
  const { id: idParam } = useParams<{ id: string }>();
  const id = Number(idParam);
  const locale = useLocale();
  const images = useCachedImages();
  const t = useTranslations("orders");
  const ui = useTranslations("catalogUI");
  const collection = useOrderStatusMutation();
  const actions = useTranslations("orders.actions");
  const edit = useTranslations("orders.edit");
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
    return <div className="h-72 animate-pulse rounded-lg bg-muted" />;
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
  const money = (value: number | string) => formatCurrency(Number(value), locale);
  const subtotal =
    order.items.reduce(
      (total, item) =>
        total + item.quantity * Number(item.unitSalePrice),
      0,
    );
  const orderTotal = subtotal + Number(order.deliveryCharged);

  return (
    <div className="mx-auto w-full max-w-400 space-y-7">
      <PageHeader
        title={ti("orderDetailTitle", { number: order.orderNumber ?? `ORD-${order.id}` })}
        description={`${ti("orderId")}: ${order.orderId}`}
        actions={
          <>
            <Button variant="outline" render={<Link href="/orders" />}>
              {edit("backToOrders")}
            </Button>
            {order.status === "delivered" && (
              <Button
                disabled={collection.isPending}
                onClick={() => collection.mutate({
                  id,
                  action: "collection",
                  received: !order.isPaymentReceived,
                })}
              >
                {actions(order.isPaymentReceived ? "undoCollection" : "collect")}
              </Button>
            )}
            {order.status === "pending" && (
              <Button render={<Link href={`/orders/${order.id}/edit`} />}>
                {edit("title")}
              </Button>
            )}
          </>
        }
      />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>{ui("details")}</CardTitle>
              <StatusBadge status={order.status} />
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Detail label={ti("customerName")} value={order.customerName} />
              <Detail label={ti("phone")} value={order.phone} />
              <Detail label={ti("address")} value={order.address} />
              <div className="min-w-0 space-y-1">
                <p className="text-sm text-muted-foreground">{ui("ad")}</p>
                {(order.ad?.id ?? order.adId) ? (
                  <Link href={`/advertising/${order.ad?.id ?? order.adId}`} className="font-medium wrap-anywhere underline underline-offset-4 hover:text-primary">
                    {order.ad?.adName || order.ad?.externalAdId || ti("adRecord")}
                  </Link>
                ) : "—"}
              </div>
              {[order.createdAt, order.deliveredAt].map((date, index) => date && (
                <Detail key={index} label={ti(index === 0 ? "createdAt" : "deliveredAt")}
                  value={new Intl.DateTimeFormat(locale, { timeZone: "Asia/Beirut",
                    dateStyle: "medium", timeStyle: "short", numberingSystem: "latn",
                  }).format(new Date(date))} />
              ))}
            </CardContent>
          </Card>
          <Card className="gap-2">
            <CardHeader><CardTitle>{ti("orderItems")}</CardTitle></CardHeader>
            <CardContent className="divide-y">
              {order.items.map((item, index) => (
                <div key={item.id ?? index} className="flex items-start gap-3 py-4">
                  <ProductThumbnail urls={images(item)} className="size-14" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-medium wrap-anywhere"><bdi>{item.productName || item.product?.name || ti("productNameUnavailable")}</bdi></p>
                    <p className="text-sm text-muted-foreground"><bdi dir="ltr">{numberFormat(item.quantity)} × {money(item.unitSalePrice)}</bdi></p>
                    <p className="text-xs text-muted-foreground">{ti("unitCost")} <bdi>{money(item.unitCost)}</bdi></p>
                  </div>
                  <bdi className="text-sm font-semibold tabular-nums">{money(item.quantity * Number(item.unitSalePrice))}</bdi>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader><CardTitle>{ui("totals")}</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex justify-between gap-3"><span>{ui("subtotal")}</span><bdi>{money(subtotal)}</bdi></div>
            <div className="flex justify-between gap-3"><span>{ti("deliveryCharged")}</span><bdi>{money(order.deliveryCharged)}</bdi></div>
            <div className="flex justify-between gap-3 border-t pt-4 text-base font-semibold"><span>{t("total")}</span><bdi>{money(orderTotal)}</bdi></div>
            <div className="flex justify-between gap-3"><span>{ui("payment")}</span><strong>{order.isPaymentReceived ? ui("paid") : ui("unpaid")}</strong></div>
            <div className="flex justify-between gap-3 border-t pt-4 text-muted-foreground"><span>{ti("deliveryCost")}</span><bdi>{money(order.deliveryCost)}</bdi></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-medium wrap-anywhere"><bdi>{value}</bdi></p>
    </div>
  );
}
