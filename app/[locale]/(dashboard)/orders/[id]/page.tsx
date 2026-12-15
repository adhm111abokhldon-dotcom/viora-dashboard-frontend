"use client";

import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { ProductThumbnail, orderImages } from "@/components/ProductThumbnail";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ErrorState from "@/components/ErrorState";
import { ArrowLeft, Package, Truck, ReceiptText, Phone } from "lucide-react";
import { CollectionState } from "@/components/CollectionState";
import StatusBadge from "@/components/StatusBadge";
import { getOrder } from "@/lib/api";
import OrderActions from "@/components/OrderActions";
import { formatCurrency, formatNumber } from "@/lib/format";

export default function OrderDetailPage() {
  const { id: idParam } = useParams<{ id: string }>();
  const id = Number(idParam);
  const locale = useLocale();
  const t = useTranslations("orders");
  const desk = useTranslations("salesDesk");
  const ui = useTranslations("catalogUI");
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
  const numberFormat = (value: number) =>
    formatNumber(value, locale as "en" | "ar");
  const money = (value: number | string) =>
    formatCurrency(Number(value), locale);
  const subtotal = order.items.reduce(
    (total, item) => total + item.quantity * Number(item.unitSalePrice),
    0,
  );
  const orderTotal = Number(order.totalAmount);

  const dateTime = new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Beirut",
    dateStyle: "medium",
    timeStyle: "short",
    numberingSystem: "latn",
  });
  const adId = order.ad?.id ?? order.adId;
  return (
    <div className="mx-auto w-full max-w-400 space-y-3 sm:space-y-4">
      <Button
        size="sm"
        variant="ghost"
        className="-ms-2 text-muted-foreground"
        render={<Link href="/orders" />}
      >
        <ArrowLeft className="rtl:rotate-180" />
        {edit("backToOrders")}
      </Button>
      <Card className="gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
          <div className="min-w-0 space-y-2">
            <h1 className="text-xl font-bold tracking-tight wrap-anywhere sm:text-3xl">
              {ti("orderDetailTitle", {
                number: order.orderNumber ?? "ORD-" + order.id,
              })}
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={order.status} />
              <CollectionState order={order} />
            </div>
          </div>
          <div className="ms-auto space-y-1 text-end">
            <p className="text-xs text-muted-foreground">
              {desk("orderTotal")}
            </p>
            <bdi
              dir="ltr"
              className="text-2xl font-bold tabular-nums sm:text-3xl"
            >
              {money(orderTotal)}
            </bdi>
          </div>
          <div className="max-xl:w-full xl:border-s xl:ps-5">
            <OrderActions order={order} detail />
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 border-t pt-3 text-xs text-muted-foreground sm:text-sm">
          <span className="wrap-anywhere">
            {desk("reference")} · <bdi>{order.orderId}</bdi>
          </span>
          <span>
            {ti("createdAt")} ·{" "}
            <time dateTime={order.createdAt}>
              {dateTime.format(new Date(order.createdAt))}
            </time>
          </span>
          {order.legacyMongoId &&
            order.status === "delivered" &&
            !order.deliveredAt && <span>{desk("noDeliveryDate")}</span>}
          {order.deliveredAt && (
            <span>
              {ti("deliveredAt")} ·{" "}
              <time dateTime={order.deliveredAt}>
                {dateTime.format(new Date(order.deliveredAt))}
              </time>
            </span>
          )}
        </div>
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(17rem,1fr)]">
        <Card className="min-w-0 gap-0 pb-0">
          <CardHeader className="flex items-center gap-2 border-b">
            <Package className="size-5 text-muted-foreground" aria-hidden />
            <CardTitle className="text-lg font-bold">
              {desk("items")}{" "}
              <span className="text-sm text-muted-foreground">
                ({numberFormat(order.items.length)})
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {order.items.map((item, index) => (
              <div
                key={item.id ?? index}
                className="flex items-start gap-3 py-4 sm:items-center"
              >
                <ProductThumbnail
                  urls={orderImages(item)}
                  className="size-14 sm:size-16"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-semibold wrap-anywhere sm:text-base">
                    <bdi>
                      {item.productName ||
                        item.product?.name ||
                        ti("productNameUnavailable")}
                    </bdi>
                  </p>
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 tabular-nums">
                    <bdi dir="ltr">
                      {numberFormat(item.quantity)} ×{" "}
                      {money(item.unitSalePrice)}
                    </bdi>
                    <span className="text-xs text-muted-foreground">
                      {ti("unitCost")}{" "}
                      <bdi dir="ltr">{money(item.unitCost)}</bdi>
                    </span>
                  </div>
                </div>
                <bdi
                  dir="ltr"
                  className="font-semibold tabular-nums sm:text-base"
                >
                  {money(item.quantity * Number(item.unitSalePrice))}
                </bdi>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="min-w-0 lg:row-span-2">
          <CardHeader className="flex items-center gap-2 border-b">
            <Truck className="size-5 text-muted-foreground" aria-hidden />
            <CardTitle className="text-lg font-bold">
              {desk("recipient")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <p className="text-base font-semibold wrap-anywhere">
                <bdi>{order.customerName}</bdi>
              </p>
              <a
                href={"tel:" + order.phone}
                className="inline-flex items-center gap-2 rounded-sm font-medium tabular-nums underline underline-offset-4 hover:text-primary focus-visible:ring-2"
              >
                <Phone className="size-4" aria-hidden />
                <bdi dir="ltr">{order.phone}</bdi>
              </a>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{ti("address")}</p>
              <p className="whitespace-pre-line wrap-anywhere">
                <bdi>{order.address || "—"}</bdi>
              </p>
            </div>
            <div className="space-y-1 border-t pt-4">
              <p className="text-xs text-muted-foreground">{ui("ad")}</p>
              {adId ? (
                <Link
                  href={"/advertising/" + adId}
                  className="rounded-sm font-medium wrap-anywhere underline underline-offset-4 hover:text-primary focus-visible:ring-2"
                >
                  <bdi>
                    {order.ad?.adName ||
                      order.ad?.externalAdId ||
                      ti("adRecord")}
                  </bdi>
                </Link>
              ) : (
                "—"
              )}
            </div>
          </CardContent>
        </Card>
        <Card className="lg:col-start-1">
          <CardHeader className="flex items-center gap-2 border-b">
            <ReceiptText className="size-5 text-muted-foreground" aria-hidden />
            <CardTitle className="text-lg font-bold">{ui("totals")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm tabular-nums">
            <div className="flex justify-between gap-3">
              <span>{ui("subtotal")}</span>
              <bdi dir="ltr">{money(subtotal)}</bdi>
            </div>
            <div className="flex justify-between gap-3">
              <span>{ti("deliveryCharged")}</span>
              <bdi dir="ltr">{money(order.deliveryCharged)}</bdi>
            </div>
            <div className="flex justify-between gap-3 border-t pt-3 text-base font-bold">
              <span>{t("total")}</span>
              <bdi dir="ltr">{money(orderTotal)}</bdi>
            </div>
            <div className="flex justify-between gap-3 border-t pt-3 text-muted-foreground">
              <span>{ti("deliveryCost")}</span>
              <bdi dir="ltr">{money(order.deliveryCost)}</bdi>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
