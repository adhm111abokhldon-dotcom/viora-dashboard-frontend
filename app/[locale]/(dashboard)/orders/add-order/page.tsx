"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdChoice, FormInput, ProductChoice } from "@/components/SearchChoice";
import { FieldError } from "@/components/ui/field";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import {
  createOrder,
  getAds,
  getProducts,
  type CreateOrderInput,
} from "@/lib/api";
import { invalidateOrder } from "@/lib/invalidate";
import { useAppToast } from "@/lib/toast";

import { calculateDraft, type OrderLine } from "@/lib/order-draft";
import { OrderSummary, LineSubtotal } from "@/components/OrderSummary";
import { apiErrorMessage } from "@/lib/errors";

function emptyLine(key: number): OrderLine {
  return { key, productId: "", quantity: "1", unitSalePrice: "" };
}

export default function NewOrderPage() {
  const t = useTranslations("orderForm");
  const validation = useTranslations("orders.edit");
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const router = useRouter();
  const toast = useAppToast();
  const queryClient = useQueryClient();

  const [customerName, setCustomerName] = useState("");
  const [orderId, setOrderId] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [adId, setAdId] = useState("");
  const [deliveryCost, setDeliveryCost] = useState("4");
  const [deliveryCharged, setDeliveryCharged] = useState("0");
  const [lines, setLines] = useState<OrderLine[]>([emptyLine(0)]);

  const productsQuery = useQuery({
    queryKey: ["products"],
    queryFn: getProducts,
  });
  const adsQuery = useQuery({
    queryKey: ["ads"],
    queryFn: getAds,
  });

  const mutation = useMutation({
    mutationFn: createOrder,
    onSuccess: async () => {
      toast.success("orderCreated");
      await invalidateOrder(queryClient, "create");
      router.push("/orders");
    },
    onError: (error) => toast.error(error, "createOrder"),
  });

  function updateLine(key: number, patch: Partial<OrderLine>) {
    if (mutation.isError) mutation.reset();
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  }

  function handleProductChange(key: number, value: string) {
    const product = productsQuery.data?.find(
      (candidate) => candidate.id === Number(value),
    );
    updateLine(key, {
      productId: value,
      unitSalePrice: product ? String(product.defaultSalePrice) : "",
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.problem || mutation.isPending) return;
    const input: CreateOrderInput = {
      customerName: customerName.trim(),
      phone: phone.trim(),
      orderId: orderId.trim(),
      address: address.trim(),
      deliveryCost: Number(deliveryCost),
      deliveryCharged: Number(deliveryCharged),
      ...(adId ? { adId: Number(adId) } : {}),
      items: lines.map((line) => ({
        productId: Number(line.productId),
        quantity: Number(line.quantity),
        unitSalePrice: Number(line.unitSalePrice),
      })),
    };
    mutation.mutate(input);
  }

  if (productsQuery.isError) {
    return (
      <ErrorState
        description={te("fetchProducts")}
        onRetry={() => void productsQuery.refetch()}
      />
    );
  }
  if (productsQuery.isPending) {
    return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  }

  const draft = calculateDraft(
    lines,
    new Map(productsQuery.data.map((product) => [product.id, product])),
    deliveryCharged,
    deliveryCost,
  );
  const availableProducts = productsQuery.data.filter(
    (product) => product.isAvailable,
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("addTitle")} />

      <form
        className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.55fr)]"
        onSubmit={handleSubmit}
      >
        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("customerInformation")}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <FormInput
                label={t("customerName")}
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                maxLength={150}
                required
              />
              <FormInput
                label={t("orderId")}
                value={orderId}
                onChange={(event) => setOrderId(event.target.value)}
                maxLength={10}
                required
              />
              <FormInput
                label={t("phone")}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                maxLength={30}
                required
              />
              <FormInput
                label={t("address")}
                fieldClass="sm:col-span-2"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                required
              />
              <AdChoice
                showSummary
                label={ti("adRecord")}
                value={adId}
                onChange={setAdId}
                ads={adsQuery.data}
                emptyLabel={ti("noLinkedAd")}
                disabled={adsQuery.isPending || adsQuery.isError}
              />
              {adsQuery.isError && (
                <FieldError>{ti("adsLoadError")}</FieldError>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("products")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {lines.map((line, index) => (
                <div
                  key={line.key}
                  className="grid min-w-0 gap-3 border-b pb-4 sm:grid-cols-4"
                >
                  <ProductChoice
                    className="min-w-0 sm:col-span-2"
                    label={t("productNumber", { number: index + 1 })}
                    value={line.productId}
                    products={availableProducts}
                    onChange={(value) => handleProductChange(line.key, value)}
                  />
                  <FormInput
                    label={t("quantity")}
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
                    label={t("sellingPriceUnit")}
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
                  {lines.length > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      className="sm:justify-self-end"
                      onClick={() =>
                        setLines((current) =>
                          current.filter((item) => item.key !== line.key),
                        )
                      }
                    >
                      {ti("removeItem")}
                    </Button>
                  )}
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setLines((current) => [...current, emptyLine(Date.now())])
                }
                disabled={availableProducts.length === 0}
              >
                {t("addAnotherProduct")}
              </Button>
              {availableProducts.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {ti("noAvailableProducts")}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("delivery")}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <FormInput
                label={t("deliveryCharged")}
                type="number"
                min="0"
                step="0.01"
                required
                value={deliveryCharged}
                onChange={(event) => setDeliveryCharged(event.target.value)}
              />
              <FormInput
                label={t("deliveryCost")}
                type="number"
                min="0"
                step="0.01"
                required
                value={deliveryCost}
                onChange={(event) => setDeliveryCost(event.target.value)}
              />
            </CardContent>
          </Card>

          {draft.problem && draft.problem !== "incompleteLine" && (
            <FieldError>{validation(draft.problem)}</FieldError>
          )}
          {mutation.error && (
            <FieldError>
              {apiErrorMessage(mutation.error, te, te("createOrder"))}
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
            {t("cancel")}
          </Button>
          <Button
            type="submit"
            disabled={mutation.isPending || Boolean(draft.problem)}
          >
            {mutation.isPending ? t("creating") : t("createOrder")}
          </Button>
        </div>
      </form>
    </div>
  );
}
