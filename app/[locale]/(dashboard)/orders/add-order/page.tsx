"use client";

import { useState, type FormEvent } from "react";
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
  createOrder,
  getAds,
  getProducts,
  type CreateOrderInput,
} from "@/lib/api";
import { useAppToast } from "@/lib/toast";

type OrderLine = {
  key: number;
  productId: string;
  quantity: string;
  unitSalePrice: string;
};

function emptyLine(key: number): OrderLine {
  return { key, productId: "", quantity: "1", unitSalePrice: "" };
}

export default function NewOrderPage() {
  const t = useTranslations("orderForm");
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
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["advertisingPerformance"] }),
      ]);
      router.push("/orders");
    },
    onError: (error) => toast.error(error, "createOrder"),
  });

  function updateLine(key: number, patch: Partial<OrderLine>) {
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

  const availableProducts = productsQuery.data.filter(
    (product) => product.isAvailable,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("addTitle")}
        description={t("addDescription")}
        actions={
          <Button variant="outline" render={<Link href="/orders" />}>
            {t("backToOrders")}
          </Button>
        }
      />

      <form className="space-y-6" onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>{t("customerInformation")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              <span>{t("customerName")}</span>
              <Input
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                maxLength={150}
                required
              />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>{t("orderId")}</span>
              <Input
                value={orderId}
                onChange={(event) => setOrderId(event.target.value)}
                maxLength={10}
                required
              />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>{t("phone")}</span>
              <Input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                maxLength={30}
                required
              />
            </label>
            <label className="space-y-2 text-sm font-medium sm:col-span-2">
              <span>{t("address")}</span>
              <Input
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                required
              />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>{t("adId")}</span>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={adId}
                onChange={(event) => setAdId(event.target.value)}
                disabled={adsQuery.isPending || adsQuery.isError}
              >
                <option value="">{ti("noLinkedAd")}</option>
                {adsQuery.data?.map((ad) => (
                  <option key={ad.id} value={ad.id}>
                    {ad.adName || ad.externalAdId || ti("adDetailsTitle", { id: ad.id })}
                  </option>
                ))}
              </select>
              {adsQuery.isError && (
                <span className="block text-xs font-normal text-destructive">
                  {ti("adsLoadError")}
                </span>
              )}
            </label>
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
                className="grid gap-3 rounded-md border p-4 sm:grid-cols-4"
              >
                <label className="space-y-2 text-sm font-medium sm:col-span-2">
                  <span>{t("productNumber", { number: index + 1 })}</span>
                  <select
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={line.productId}
                    onChange={(event) =>
                      handleProductChange(line.key, event.target.value)
                    }
                    required
                  >
                    <option value="">{t("selectProduct")}</option>
                    {availableProducts.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} · {t("availableStock", { count: product.stockQuantity ?? 0 })}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-2 text-sm font-medium">
                  <span>{t("quantity")}</span>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    value={line.quantity}
                    onChange={(event) =>
                      updateLine(line.key, { quantity: event.target.value })
                    }
                    required
                  />
                </label>
                <label className="space-y-2 text-sm font-medium">
                  <span>{t("sellingPriceUnit")}</span>
                  <Input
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
                </label>
                {lines.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    className="sm:col-span-4 sm:justify-self-end"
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
            <label className="space-y-2 text-sm font-medium">
              <span>{t("deliveryCharged")}</span>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={deliveryCharged}
                onChange={(event) => setDeliveryCharged(event.target.value)}
              />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>{t("deliveryCost")}</span>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={deliveryCost}
                onChange={(event) => setDeliveryCost(event.target.value)}
              />
            </label>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/orders")}
            disabled={mutation.isPending}
          >
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? t("creating") : t("createOrder")}
          </Button>
        </div>
      </form>
    </div>
  );
}
