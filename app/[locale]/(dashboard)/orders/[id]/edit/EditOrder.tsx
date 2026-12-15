"use client";

import { useState, type FormEvent } from "react";
import { FinalFields, PaymentChoice } from "./FinalFields";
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

export default function EditOrder({ configured }: { configured: boolean }) {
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
  const [paid, setPaid] = useState<string>();
  const [lines, setLines] = useState<OrderLine[]>();

  const orderQuery = useQuery({
    queryKey: ["order", id],
    queryFn: () => getOrder(id),
    enabled: Number.isInteger(id) && id > 0,
  });
  const productsQuery = useQuery({
    queryKey: ["products"],
    queryFn: getProducts,
    enabled: orderQuery.data?.status === "pending",
  });
  const adsQuery = useQuery({
    queryKey: ["ads"],
    queryFn: getAds,
  });

  const order = orderQuery.data;
  const reserved = new Map<number, number>();
  for (const item of order?.items ?? [])
    reserved.set(
      item.productId,
      (reserved.get(item.productId) ?? 0) + item.quantity,
    );
  const mutation = useMutation({
    mutationFn: (input: UpdateOrderInput) => updateOrder(id, input),
    onSuccess: async (updated) => {
      toast.success("orderUpdated");
      const stockChanged =
        updated.items.length !== order?.items.length ||
        updated.items.some(
          (item) => reserved.get(item.productId) !== item.quantity,
        );
      await invalidateOrder(
        queryClient,
        stockChanged ? "editStock" : "edit",
        id,
      );
      router.push("/orders");
    },
    onError: (error) => toast.error(error, "updateOrder"),
  });

  if (!Number.isInteger(id) || id < 1) {
    return <ErrorState description={t("notFound")} />;
  }
  const pending = order?.status === "pending";
  if (orderQuery.isError || (pending && productsQuery.isError)) {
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
  if (orderQuery.isPending || (pending && productsQuery.isPending)) {
    return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  }
  if (!order) {
    return <ErrorState description={t("notFound")} />;
  }
  const currentOrder = order;
  const legacy = !!order.legacyMongoId;
  const additionalFields = (
    <FinalFields
      key={id}
      order={order}
      adsError={adsQuery.isError}
      ads={adsQuery.data}
      configured={configured}
    />
  );
  if (
    !pending &&
    (legacy ||
      (order.status === "delivered" && order.isPaymentReceived != null))
  )
    return (
      <div className="space-y-4">
        <PageHeader
          compact
          title={t("title")}
          actions={
            <Button variant="outline" render={<Link href={"/orders/" + id} />}>
              {ti("cancel")}
            </Button>
          }
        />
        {additionalFields}
      </div>
    );
  if (!pending || !productsQuery.data) {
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

  const products = new Map(
    productsQuery.data.map((product) => [product.id, product]),
  );
  const requested = new Map<number, number>();
  const prices = new Map<number, number>();
  let totalCents = Math.round(
    Number(deliveryCharged ?? currentOrder.deliveryCharged) * 100,
  );
  let problem: string | undefined;
  for (const line of currentLines) {
    const id = Number(line.productId);
    const quantity = Number(line.quantity);
    const price = Number(line.unitSalePrice);
    if (
      !id ||
      !line.unitSalePrice.trim() ||
      !Number.isFinite(price) ||
      price < 0
    ) {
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
    if ((problem && lines) || !currentLines.length || mutation.isPending)
      return;
    const items: OrderItemInput[] = currentLines.map((line) => ({
      productId: Number(line.productId),
      quantity: Number(line.quantity),
      unitSalePrice: Number(line.unitSalePrice),
    }));
    const patch: UpdateOrderInput = {};
    if (
      customerName !== undefined &&
      customerName !== currentOrder.customerName
    )
      patch.customerName = customerName;
    if (phone !== undefined && phone !== currentOrder.phone)
      patch.phone = phone;
    if (orderId !== undefined && orderId !== currentOrder.orderId)
      patch.orderId = orderId;
    if (!legacy && address !== undefined && address !== currentOrder.address)
      patch.address = address;
    if (
      !legacy &&
      adId &&
      Number(adId) !== (currentOrder.ad?.id ?? currentOrder.adId)
    )
      patch.adId = Number(adId);
    if (
      deliveryCost !== undefined &&
      Number(deliveryCost) !== Number(currentOrder.deliveryCost)
    )
      patch.deliveryCost = Number(deliveryCost);
    if (
      deliveryCharged !== undefined &&
      Number(deliveryCharged) !== Number(currentOrder.deliveryCharged)
    )
      patch.deliveryCharged = Number(deliveryCharged);
    if (paid !== undefined && paid !== String(currentOrder.isPaymentReceived))
      patch.isPaymentReceived = paid === "true";
    if (lines) patch.items = items;
    if (Object.keys(patch).length) mutation.mutate(patch);
    else router.push("/orders/" + id);
  }

  const availableProducts = productsQuery.data.filter(
    (product) => product.isAvailable || reserved.has(product.id),
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} />
      <form
        className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]"
        onSubmit={handleSubmit}
      >
        <Card>
          <CardHeader>
            <CardTitle>{t("orderInformation")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormInput
              label={ti("customerName")}
              value={customerName ?? currentOrder.customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              maxLength={150}
              required
            />
            <FormInput
              label={ti("orderId")}
              value={orderId ?? currentOrder.orderId ?? ""}
              onChange={(event) => setOrderId(event.target.value)}
              maxLength={10}
              required
            />
            <FormInput
              label={ti("phone")}
              value={phone ?? currentOrder.phone}
              onChange={(event) => setPhone(event.target.value)}
              maxLength={30}
              required
            />
            {(!legacy || currentOrder.isPaymentReceived != null) && (
              <PaymentChoice
                value={paid ?? String(currentOrder.isPaymentReceived ?? "")}
                onChange={setPaid}
              />
            )}
            {!legacy && (
              <>
                <FormInput
                  label={ti("address")}
                  value={address ?? currentOrder.address ?? ""}
                  onChange={(event) => setAddress(event.target.value)}
                  required
                />
                <AdChoice
                  label={ti("adRecord")}
                  value={
                    adId ??
                    String(currentOrder.ad?.id ?? currentOrder.adId ?? "")
                  }
                  onChange={setAdId}
                  ads={adsQuery.data}
                  fallback={currentOrder.ad?.adName ?? undefined}
                  emptyLabel={
                    currentOrder.ad?.id || currentOrder.adId
                      ? undefined
                      : ti("noLinkedAd")
                  }
                  disabled={adsQuery.isPending || adsQuery.isError}
                />
                {adsQuery.isError && (
                  <FieldError>{ti("adsLoadError")}</FieldError>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card className="xl:row-span-2 xl:col-start-2 xl:row-start-1">
          <CardHeader>
            <CardTitle>{t("productsDescription")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {currentLines.map((line, index) => (
              <div
                key={line.key}
                className="grid min-w-0 gap-3 border-b pb-4 sm:grid-cols-4"
              >
                <ProductChoice
                  className="min-w-0 sm:col-span-2"
                  label={t("itemNumber", { number: index + 1 })}
                  value={line.productId}
                  products={availableProducts}
                  fallback={
                    currentOrder.items.find(
                      (item) => item.productId === Number(line.productId),
                    )?.productName ?? undefined
                  }
                  onChange={(productId) => {
                    const product = products.get(Number(productId));
                    updateLine(line.key, {
                      productId,
                      unitSalePrice: product
                        ? String(product.defaultSalePrice)
                        : "",
                    });
                  }}
                />
                <FormInput
                  label={ti("quantity")}
                  type="number"
                  min="1"
                  step="1"
                  value={line.quantity}
                  onChange={(event) =>
                    updateLine(line.key, { quantity: event.target.value })
                  }
                  required
                />
                <FormInput
                  label={t("unitPrice")}
                  type="number"
                  min="0"
                  step="0.01"
                  value={line.unitSalePrice}
                  onChange={(event) =>
                    updateLine(line.key, { unitSalePrice: event.target.value })
                  }
                  required
                />
                {currentLines.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentLines.length <= 1 || mutation.isPending}
                    onClick={() =>
                      setLines(
                        currentLines.filter((item) => item.key !== line.key),
                      )
                    }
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
                    key:
                      Math.max(...currentLines.map((line) => line.key), 0) + 1,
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
            <FormInput
              label={ti("deliveryCharged")}
              type="number"
              min="0"
              step="0.01"
              value={deliveryCharged ?? currentOrder.deliveryCharged}
              onChange={(event) => setDeliveryCharged(event.target.value)}
            />
            <FormInput
              label={ti("deliveryCost")}
              type="number"
              min="0"
              step="0.01"
              value={deliveryCost ?? currentOrder.deliveryCost}
              onChange={(event) => setDeliveryCost(event.target.value)}
            />
          </CardContent>
        </Card>
        {problem && lines && <FieldError>{problem}</FieldError>}
        <div
          aria-live="polite"
          className="col-span-full text-end font-semibold tabular-nums"
        >
          {ti("orderTotal")}{" "}
          {problem ? "—" : formatCurrency(totalCents / 100, locale)}
        </div>
        <div className="col-span-full flex flex-wrap justify-end gap-3 rounded-lg border bg-card p-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/orders")}
            disabled={mutation.isPending}
          >
            {ti("cancel")}
          </Button>
          <Button
            type="submit"
            disabled={
              mutation.isPending ||
              Boolean(problem && lines) ||
              !currentLines.length
            }
          >
            {mutation.isPending ? ti("saving") : ti("saveChanges")}
          </Button>
        </div>
      </form>
      {legacy && additionalFields}
    </div>
  );
}
