"use client";

import { useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import {
  getAds,
  getOrder,
  getProducts,
  updateOrder,
  type OrderItemInput,
  type UpdateOrderInput,
} from "@/lib/api";
import { useAppToast } from "@/lib/toast";

type OrderLine = {
  key: number;
  productId: string;
  quantity: string;
  unitSalePrice: string;
};

export default function EditOrderPage() {
  const { id: idParam } = useParams<{ id: string }>();
  const id = Number(idParam);
  const t = useTranslations("orders.edit");
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const router = useRouter();
  const toast = useAppToast();
  const queryClient = useQueryClient();
  const [customerName, setCustomerName] = useState<string>();
  const [orderId, setOrderId] = useState<string>();
  const [phone, setPhone] = useState<string>();
  const [address, setAddress] = useState<string>();
  const [deliveryCost, setDeliveryCost] = useState<string>();
  const [deliveryCharged, setDeliveryCharged] = useState<string>();
  const [adId, setAdId] = useState<string>();
  const [isPaymentReceived, setIsPaymentReceived] = useState<boolean>();
  const [lines, setLines] = useState<OrderLine[]>();

  const orderQuery = useQuery({
    queryKey: ["order", id],
    queryFn: () => getOrder(id),
    enabled: Number.isInteger(id) && id > 0,
  });
  const productsQuery = useQuery({
    queryKey: ["products"],
    queryFn: getProducts,
  });
  const adsQuery = useQuery({
    queryKey: ["ads"],
    queryFn: getAds,
  });

  const order = orderQuery.data;
  const mutation = useMutation({
    mutationFn: (input: UpdateOrderInput) => updateOrder(id, input),
    onSuccess: async () => {
      toast.success("orderUpdated");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["order", id] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["advertisingPerformance"] }),
      ]);
      router.push("/orders");
    },
    onError: (error) => toast.error(error, "updateOrder"),
  });

  if (!Number.isInteger(id) || id < 1) {
    return <ErrorState description={t("notFound")} />;
  }
  if (orderQuery.isError || productsQuery.isError) {
    return (
      <ErrorState
        description={te("fetchOrder")}
        onRetry={() => {
          void orderQuery.refetch();
          void productsQuery.refetch();
        }}
      />
    );
  }
  if (orderQuery.isPending || productsQuery.isPending) {
    return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  }
  if (!order) {
    return <ErrorState description={t("notFound")} />;
  }
  const currentOrder = order;
  if (currentOrder.status !== "pending") {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("description")} />
        <Card>
          <CardHeader>
            <CardTitle>{ti("orderEditUnavailableTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {ti("orderEditUnavailable")}
            </p>
            <Button variant="outline" render={<Link href="/orders" />}>
              {t("backToOrders")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentLines =
    lines ??
    currentOrder.items.map((item, index) => ({
      key: item.id ?? index,
      productId: String(item.productId),
      quantity: String(item.quantity),
      unitSalePrice: String(item.unitSalePrice),
    }));

  function updateLine(key: number, patch: Partial<OrderLine>) {
    setLines((current) =>
      (current ?? currentLines).map((line) =>
        line.key === key ? { ...line, ...patch } : line,
      ),
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const items: OrderItemInput[] = currentLines.map((line) => ({
      productId: Number(line.productId),
      quantity: Number(line.quantity),
      unitSalePrice: Number(line.unitSalePrice),
    }));
    const selectedAdId =
      adId === undefined
        ? (currentOrder.ad?.id ?? currentOrder.adId)
        : adId
          ? Number(adId)
          : null;
    mutation.mutate({
      customerName: customerName ?? currentOrder.customerName,
      orderId: orderId ?? currentOrder.orderId,
      phone: phone ?? currentOrder.phone,
      address: address ?? currentOrder.address,
      deliveryCost: Number(deliveryCost ?? currentOrder.deliveryCost),
      deliveryCharged: Number(deliveryCharged ?? currentOrder.deliveryCharged),
      ...(typeof selectedAdId === "number" ? { adId: selectedAdId } : {}),
      isPaymentReceived: isPaymentReceived ?? currentOrder.isPaymentReceived,
      items,
    });
  }

  const availableProducts = productsQuery.data.filter(
    (product) =>
      product.isAvailable ||
      currentOrder.items.some((item) => item.productId === product.id),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button variant="outline" render={<Link href="/orders" />}>
            {t("backToOrders")}
          </Button>
        }
      />
      <form className="space-y-6" onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>{t("orderInformation")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("customerName")}</span>
              <Input value={customerName ?? currentOrder.customerName} onChange={(event) => setCustomerName(event.target.value)} maxLength={150} required />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("orderId")}</span>
              <Input value={orderId ?? currentOrder.orderId} onChange={(event) => setOrderId(event.target.value)} maxLength={10} required />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("phone")}</span>
              <Input value={phone ?? currentOrder.phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} required />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("address")}</span>
              <Input value={address ?? currentOrder.address} onChange={(event) => setAddress(event.target.value)} required />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("adId")}</span>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={adId ?? (currentOrder.ad?.id ?? currentOrder.adId ? String(currentOrder.ad?.id ?? currentOrder.adId) : "")}
                onChange={(event) => setAdId(event.target.value)}
                disabled={adsQuery.isPending || adsQuery.isError}
              >
                <option value="" disabled={Boolean(currentOrder.ad?.id ?? currentOrder.adId)}>
                  {ti("noLinkedAd")}
                </option>
                {(currentOrder.ad?.id ?? currentOrder.adId) && !adsQuery.data?.some((ad) => ad.id === (currentOrder.ad?.id ?? currentOrder.adId)) && (
                  <option value={String(currentOrder.ad?.id ?? currentOrder.adId)}>
                    {currentOrder.ad?.adName ?? ti("adDetailsTitle", { id: (currentOrder.ad?.id ?? currentOrder.adId) ?? 0 })}
                  </option>
                )}
                {adsQuery.data?.map((ad) => (
                  <option key={ad.id} value={ad.id}>
                    {ad.adName || ad.externalAdId || ti("adDetailsTitle", { id: ad.id })}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-3 text-sm font-medium">
              <input
                type="checkbox"
                checked={isPaymentReceived ?? currentOrder.isPaymentReceived}
                onChange={(event) => setIsPaymentReceived(event.target.checked)}
              />
              {ti("paymentReceived")}
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("productsDescription")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {currentLines.map((line, index) => (
              <div key={line.key} className="grid gap-3 rounded-md border p-4 sm:grid-cols-3">
                <label className="space-y-2 text-sm font-medium">
                  <span>{t("itemNumber", { number: index + 1 })}</span>
                  <select
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={line.productId}
                    onChange={(event) => updateLine(line.key, { productId: event.target.value })}
                    required
                  >
                    <option value="">{ti("selectProduct")}</option>
                    {availableProducts.map((product) => (
                      <option key={product.id} value={product.id}>{product.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-2 text-sm font-medium">
                  <span>{ti("quantity")}</span>
                  <Input type="number" min="1" step="1" value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} required />
                </label>
                <label className="space-y-2 text-sm font-medium">
                  <span>{t("unitPrice")}</span>
                  <Input type="number" min="0" step="0.01" value={line.unitSalePrice} onChange={(event) => updateLine(line.key, { unitSalePrice: event.target.value })} required />
                </label>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setLines([
                  ...currentLines,
                  {
                    key: Math.max(...currentLines.map((line) => line.key), 0) + 1,
                    productId: "",
                    quantity: "1",
                    unitSalePrice: "",
                  },
                ])
              }
            >
              {t("addItem")}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{ti("delivery")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("deliveryCharged")}</span>
              <Input type="number" min="0" step="0.01" value={deliveryCharged ?? currentOrder.deliveryCharged} onChange={(event) => setDeliveryCharged(event.target.value)} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>{ti("deliveryCost")}</span>
              <Input type="number" min="0" step="0.01" value={deliveryCost ?? currentOrder.deliveryCost} onChange={(event) => setDeliveryCost(event.target.value)} />
            </label>
          </CardContent>
        </Card>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.push("/orders")} disabled={mutation.isPending}>
            {ti("cancel")}
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? ti("saving") : ti("saveChanges")}
          </Button>
        </div>
      </form>
    </div>
  );
}
