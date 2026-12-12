"use client";

import { useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdChoice, FormInput, ProductChoice } from "@/components/SearchChoice";
import { FieldError } from "@/components/ui/field";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import {
  canRemoveOrderLines,
  getAds,
  getOrder,
  getProducts,
  updateOrder,
  type OrderItemInput,
  type UpdateOrderInput,
} from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { invalidateOrder } from "@/lib/invalidate";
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
  const locale = useLocale();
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
  const reserved = new Map(order?.items.map((item) => [item.productId, item.quantity]));
  const mutation = useMutation({
    mutationFn: (input: UpdateOrderInput) => updateOrder(id, input),
    onSuccess: async (updated) => {
      toast.success("orderUpdated");
      const stockChanged = updated.items.length !== order?.items.length ||
        updated.items.some((item) => reserved.get(item.productId) !== item.quantity);
      await invalidateOrder(queryClient, stockChanged ? "editStock" : "edit", id);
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
        <PageHeader title={t("title")} />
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
      key: index,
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

  const products = new Map(productsQuery.data.map((product) => [product.id, product]));
  const requested = new Map<number, number>();
  const prices = new Map<number, number>();
  let totalCents = Math.round(Number(deliveryCharged ?? currentOrder.deliveryCharged) * 100);
  let problem: string | undefined;
  for (const line of currentLines) {
    const id = Number(line.productId);
    const quantity = Number(line.quantity);
    const price = Number(line.unitSalePrice);
    if (!id || !line.unitSalePrice.trim() || !Number.isFinite(price) || price < 0) {
      problem = t("incompleteLine");
      break;
    }
    if (prices.has(id) && prices.get(id) !== price) {
      problem = t("differentPrices");
      break;
    }
    prices.set(id, price);
    const count = (requested.get(id) ?? 0) + quantity;
    requested.set(id, count);
    const product = products.get(id);
    const held = reserved.get(id) ?? 0;
    const extra = product?.isAvailable ? product.stockQuantity : 0;
    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      !Number.isSafeInteger(count) ||
      (extra !== undefined && count > held + extra)
    ) {
      problem = t("invalidQuantity");
      break;
    }
    totalCents += Math.round(price * 100) * quantity;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (problem || !currentLines.length || mutation.isPending) return;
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
      items,
    });
  }

  const availableProducts = productsQuery.data.filter(
    (product) =>
      product.isAvailable ||
      reserved.has(product.id),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
      />
      <form className="space-y-6" onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>{t("orderInformation")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormInput label={ti("customerName")} value={customerName ?? currentOrder.customerName} onChange={(event) => setCustomerName(event.target.value)} maxLength={150} required />
            <FormInput label={ti("orderId")} value={orderId ?? currentOrder.orderId} onChange={(event) => setOrderId(event.target.value)} maxLength={10} required />
            <FormInput label={ti("phone")} value={phone ?? currentOrder.phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} required />
            <FormInput label={ti("address")} value={address ?? currentOrder.address} onChange={(event) => setAddress(event.target.value)} required />
            <AdChoice
              label={ti("adRecord")}
              value={adId ?? String(currentOrder.ad?.id ?? currentOrder.adId ?? "")}
              onChange={setAdId}
              ads={adsQuery.data}
              fallback={currentOrder.ad?.adName ?? undefined}
              emptyLabel={currentOrder.ad?.id || currentOrder.adId ? undefined : ti("noLinkedAd")}
              disabled={adsQuery.isPending || adsQuery.isError}
            />
            {adsQuery.isError && <FieldError>{ti("adsLoadError")}</FieldError>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("productsDescription")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {currentLines.map((line, index) => (
              <div key={line.key} className="grid gap-3 rounded-md border p-4 sm:grid-cols-4">
                <ProductChoice
                  className="min-w-0 sm:col-span-2"
                  label={t("itemNumber", { number: index + 1 })}
                  value={line.productId}
                  products={availableProducts}
                  fallback={currentOrder.items.find((item) => item.productId === Number(line.productId))?.productName ?? undefined}
                  onChange={(productId) => {
                    const product = products.get(Number(productId));
                    updateLine(line.key, {
                      productId,
                      unitSalePrice: product ? String(product.defaultSalePrice) : "",
                    });
                  }}
                />
                <FormInput label={ti("quantity")} type="number" min="1" step="1" value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} required />
                <FormInput label={t("unitPrice")} type="number" min="0" step="0.01" value={line.unitSalePrice} onChange={(event) => updateLine(line.key, { unitSalePrice: event.target.value })} required />
                {(canRemoveOrderLines || line.key >= currentOrder.items.length) && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentLines.length <= 1 || mutation.isPending}
                    onClick={() => setLines(currentLines.filter((item) => item.key !== line.key))}
                  >
                    {t("removeLine")}
                  </Button>
                )}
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
            <FormInput label={ti("deliveryCharged")} type="number" min="0" step="0.01" value={deliveryCharged ?? currentOrder.deliveryCharged} onChange={(event) => setDeliveryCharged(event.target.value)} />
            <FormInput label={ti("deliveryCost")} type="number" min="0" step="0.01" value={deliveryCost ?? currentOrder.deliveryCost} onChange={(event) => setDeliveryCost(event.target.value)} />
          </CardContent>
        </Card>
        {problem && <FieldError>{problem}</FieldError>}
        <div aria-live="polite" className="text-end font-semibold tabular-nums">
          {ti("orderTotal")} {problem ? "—" : formatCurrency(totalCents / 100, locale)}
        </div>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.push("/orders")} disabled={mutation.isPending}>
            {ti("cancel")}
          </Button>
          <Button type="submit" disabled={mutation.isPending || Boolean(problem) || !currentLines.length}>
            {mutation.isPending ? ti("saving") : ti("saveChanges")}
          </Button>
        </div>
      </form>
    </div>
  );
}
