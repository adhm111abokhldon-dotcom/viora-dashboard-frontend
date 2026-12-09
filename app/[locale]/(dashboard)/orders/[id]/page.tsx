"use client";

import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import { getOrder } from "@/lib/api";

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
  const numberFormat = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={ti("orderDetailTitle", { number: order.orderNumber })}
        description={`${ti("orderId")}: ${order.orderId}`}
        actions={
          order.status === "pending" ? (
            <Button render={<Link href={`/orders/${order.id}/edit`} />}>
              {ti("editOrder")}
            </Button>
          ) : (
            <Button variant="outline" render={<Link href="/orders" />}>
              {ti("backToOrders")}
            </Button>
          )
        }
      />
      <Card>
        <CardHeader><CardTitle>{ti("orderDetails")}</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
            <p className="text-sm text-muted-foreground">{ti("adId")}</p>
            {order.adId ? (
              <Link
                href={`/advertising/${order.adId}`}
                className="font-medium text-primary hover:underline"
              >
                #{order.adId}
              </Link>
            ) : (
              <p className="font-medium">—</p>
            )}
          </div>
          <Detail
            label={ti("deliveryCharged")}
            value={numberFormat.format(Number(order.deliveryCharged))}
          />
          <Detail
            label={ti("deliveryCost")}
            value={numberFormat.format(Number(order.deliveryCost))}
          />
          <Detail
            label={ti("createdAt")}
            value={new Date(order.createdAt).toLocaleString(locale)}
          />
          {order.deliveredAt && (
            <Detail
              label={ti("deliveredAt")}
              value={new Date(order.deliveredAt).toLocaleString(locale)}
            />
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>{ti("orderItems")}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {order.items.map((item, index) => (
            <div
              key={item.id ?? `${item.productId}-${index}`}
              className="grid gap-3 rounded-md border p-4 sm:grid-cols-5"
            >
              <div className="font-medium sm:col-span-2">
                {item.product?.name ?? `${ti("productId")} ${item.productId}`}
              </div>
              <Detail label={ti("quantity")} value={numberFormat.format(item.quantity)} />
              <Detail
                label={ti("unitSalePrice")}
                value={numberFormat.format(Number(item.unitSalePrice))}
              />
              <Detail
                label={ti("unitCost")}
                value={numberFormat.format(Number(item.unitCost))}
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
