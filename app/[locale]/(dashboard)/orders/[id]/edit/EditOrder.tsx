"use client";

import { useState, type FormEvent } from "react";
import { FilterSelect } from "@/components/FilterSelect";
import { useParams } from "next/navigation";
import { formatCurrency } from "@/lib/format";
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
  type UpdateOrderInput,
} from "@/lib/api";
import { invalidateOrder } from "@/lib/invalidate";
import { useAppToast } from "@/lib/toast";

import {
  calculateDraft,
  savedSummary,
  type OrderLine,
} from "@/lib/order-draft";
import { OrderSummary, LineSubtotal } from "@/components/OrderSummary";
import { apiErrorMessage } from "@/lib/errors";

export default function EditOrder() {
  const locale = useLocale();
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
    enabled:
      orderQuery.data?.status === "pending" ||
      orderQuery.data?.status === "delivered",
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
  const savedAdId = String(currentOrder.ad?.id ?? currentOrder.adId ?? "");
  const invalidReference = orderId !== undefined && !orderId.trim();
  if (order.status === "cancelled") {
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
    (pending ? lines : undefined) ??
    currentOrder.items.map((item, index) => ({
      key: index,
      productId: String(item.productId),
      quantity: String(item.quantity),
      unitSalePrice: String(item.unitSalePrice),
    }));

  function updateLine(key: number, patch: Partial<OrderLine>) {
    if (mutation.isError) mutation.reset();
    setLines((current) =>
      (current ?? currentLines).map((line) =>
        line.key === key ? { ...line, ...patch } : line,
      ),
    );
  }

  const products = new Map(
    (productsQuery.data ?? []).map((product) => [product.id, product]),
  );
  const draft = pending
    ? calculateDraft(
        currentLines,
        products,
        deliveryCharged ?? currentOrder.deliveryCharged,
        deliveryCost ?? currentOrder.deliveryCost,
        currentOrder.items,
      )
    : savedSummary(currentOrder);
  const problem = pending && draft.problem && t(draft.problem);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      mutation.isPending ||
      invalidReference ||
      (pending && ((problem && lines) || !currentLines.length))
    )
      return;
    const patch: UpdateOrderInput = {};
    if (
      customerName !== undefined &&
      customerName !== currentOrder.customerName
    )
      patch.customerName = customerName;
    if (phone !== undefined && phone !== currentOrder.phone)
      patch.phone = phone;
    if (address !== undefined && address !== (currentOrder.address ?? ""))
      patch.address = address;
    if (orderId !== undefined && orderId.trim() !== currentOrder.orderId)
      patch.orderId = orderId.trim();
    if (adId !== undefined && adId !== savedAdId)
      patch.adId = adId === "" ? null : Number(adId);
    if (currentOrder.status === "pending") {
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
      if (lines)
        patch.items = lines.map((line) => ({
          productId: Number(line.productId),
          quantity: Number(line.quantity),
          unitSalePrice: Number(line.unitSalePrice),
        }));
    }
    if (Object.keys(patch).length) mutation.mutate(patch);
    else router.push("/orders/" + id);
  }

  const availableProducts = (productsQuery.data ?? []).filter(
    (product) => product.isAvailable || reserved.has(product.id),
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} />
      <form
        className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.55fr)]"
        onSubmit={handleSubmit}
      >
        <div className="min-w-0 space-y-4">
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
              <div className="space-y-1">
                <FormInput
                  label={ti("orderId")}
                  value={orderId ?? currentOrder.orderId ?? ""}
                  onChange={(event) => setOrderId(event.target.value)}
                  maxLength={24}
                  dir="auto"
                  aria-invalid={invalidReference}
                  required
                />
                {invalidReference && (
                  <FieldError>{t("referenceRequired")}</FieldError>
                )}
              </div>
              <FormInput
                label={ti("phone")}
                value={phone ?? currentOrder.phone}
                onChange={(event) => setPhone(event.target.value)}
                maxLength={30}
                required
              />
              {pending && (
                <PaymentChoice
                  value={paid ?? String(currentOrder.isPaymentReceived ?? "")}
                  onChange={setPaid}
                />
              )}
              <FormInput
                label={ti("address")}
                value={address ?? currentOrder.address ?? ""}
                onChange={(event) => setAddress(event.target.value)}
                required={Boolean(currentOrder.address)}
              />
              <AdChoice
                showSummary
                label={ti("adRecord")}
                value={adId ?? savedAdId}
                onChange={setAdId}
                ads={adsQuery.data}
                fallback={
                  currentOrder.ad?.adName ||
                  currentOrder.ad?.externalAdId ||
                  undefined
                }
                emptyLabel={ti("noLinkedAd")}
                disabled={adsQuery.isPending || adsQuery.isError}
              />
              {adsQuery.isError && (
                <div className="sm:col-span-full">
                  <FieldError>{ti("adsLoadError")}</FieldError>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={adsQuery.isFetching}
                    onClick={() => void adsQuery.refetch()}
                  >
                    {ti("retry")}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                {pending ? t("productsDescription") : t("savedItems")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!pending
                ? currentOrder.items.map((item, index) => (
                    <div
                      key={item.id ?? index}
                      className="grid gap-2 border-b pb-4 text-sm last:border-0 last:pb-0 sm:grid-cols-4"
                    >
                      <strong className="wrap-anywhere sm:col-span-full">
                        {item.productName ??
                          item.product?.name ??
                          t("itemNumber", { number: index + 1 })}
                      </strong>
                      <span className="sm:col-span-2">
                        {ti("quantity")}: {item.quantity}
                      </span>
                      <span className="sm:col-span-2">
                        {t("unitPrice")}{" "}
                        <bdi dir="ltr">
                          {formatCurrency(Number(item.unitSalePrice), locale)}
                        </bdi>
                      </span>
                      <LineSubtotal cents={draft.subtotals[index]} />
                    </div>
                  ))
                : currentLines.map((line, index) => (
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
                          updateLine(line.key, {
                            unitSalePrice: event.target.value,
                          })
                        }
                        required
                      />
                      <LineSubtotal cents={draft.subtotals[index]} />
                      {currentLines.length > 1 && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            currentLines.length <= 1 || mutation.isPending
                          }
                          onClick={() =>
                            setLines(
                              currentLines.filter(
                                (item) => item.key !== line.key,
                              ),
                            )
                          }
                        >
                          {t("removeLine")}
                        </Button>
                      )}
                    </div>
                  ))}
              {pending && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setLines([
                      ...currentLines,
                      {
                        key:
                          Math.max(...currentLines.map((line) => line.key), 0) +
                          1,
                        productId: "",
                        quantity: "1",
                        unitSalePrice: "",
                      },
                    ])
                  }
                >
                  {t("addItem")}
                </Button>
              )}
            </CardContent>
          </Card>

          {pending && (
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
                  required
                  value={deliveryCharged ?? currentOrder.deliveryCharged}
                  onChange={(event) => setDeliveryCharged(event.target.value)}
                />
                <FormInput
                  label={ti("deliveryCost")}
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={deliveryCost ?? currentOrder.deliveryCost}
                  onChange={(event) => setDeliveryCost(event.target.value)}
                />
              </CardContent>
            </Card>
          )}
          {problem && lines && <FieldError>{problem}</FieldError>}
          {mutation.error && (
            <FieldError>
              {apiErrorMessage(mutation.error, te, te("updateOrder"))}
            </FieldError>
          )}
        </div>
        <OrderSummary draft={draft} />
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
              invalidReference ||
              Boolean(problem && lines) ||
              (pending && !currentLines.length)
            }
          >
            {mutation.isPending ? ti("saving") : ti("saveChanges")}
          </Button>
        </div>
      </form>
    </div>
  );
}

function PaymentChoice({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("salesDesk");
  return (
    <FilterSelect
      label={t("filterPayment")}
      value={value}
      onChange={onChange}
      options={[
        ...(!value ? [{ value: "", label: t("unknown") }] : []),
        { value: "true", label: t("paid") },
        { value: "false", label: t("unpaid") },
      ]}
    />
  );
}
