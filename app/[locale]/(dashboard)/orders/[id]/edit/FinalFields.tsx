"use client";
import { useState, useRef } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AdChoice, FormInput } from "@/components/SearchChoice";
import { FilterSelect } from "@/components/FilterSelect";
import { type Order, type Ad, updateOrder } from "@/lib/api";
import { invalidateOrder } from "@/lib/invalidate";
import { useAppToast } from "@/lib/toast";
import { saveLegacy } from "./legacy";

export function PaymentChoice({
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
export function FinalFields({
  order,
  ads,
  configured,
  adsError,
}: {
  order: Order;
  ads?: Ad[];
  configured: boolean;
  adsError: boolean;
}) {
  const desk = useTranslations("salesDesk"),
    ti = useTranslations("integration"),
    te = useTranslations("errors");
  const password = useRef<HTMLInputElement>(null);
  const client = useQueryClient(),
    toast = useAppToast();
  const legacy = !!order.legacyMongoId;
  const initialAd = String(order.ad?.id ?? order.adId ?? "");
  const [address, setAddress] = useState(order.address ?? "");
  const [ad, setAd] = useState(initialAd);
  const [paid, setPaid] = useState(String(order.isPaymentReceived ?? ""));
  const changes = {
    ...(legacy && address !== (order.address ?? "")
      ? { address: address.trim() }
      : {}),
    ...(legacy && ad && ad !== initialAd ? { adId: Number(ad) } : {}),
    ...(paid && paid !== String(order.isPaymentReceived ?? "")
      ? { isPaymentReceived: paid === "true" }
      : {}),
  };
  const admin =
    legacy &&
    (order.status === "cancelled" ||
      order.isPaymentReceived == null ||
      changes.address !== undefined ||
      changes.adId !== undefined);
  const mutation = useMutation({
    mutationFn: async () => {
      if (!admin) {
        await updateOrder(order.id, {
          isPaymentReceived: changes.isPaymentReceived,
        });
        return;
      }
      const result = await saveLegacy(
        order.id,
        changes,
        password.current?.value ?? "",
      );
      if (result.error)
        throw new Error(
          result.error === "invalid"
            ? result.message || te("updateOrder")
            : desk(result.error),
        );
    },
    onSuccess: async () => {
      if (changes.address !== undefined) setAddress(changes.address);
      await invalidateOrder(client, "edit", order.id);
      toast.success("orderUpdated");
    },
    onSettled: () => {
      if (password.current) password.current.value = "";
    },
  });
  const locked = legacy && !configured;
  const readOnly =
    locked && (order.status !== "delivered" || order.isPaymentReceived == null);
  const disabled =
    mutation.isPending ||
    !Object.keys(changes).length ||
    changes.address === "" ||
    (admin && !configured);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {legacy ? desk("legacy") : desk("filterPayment")} ·{" "}
          <bdi>{order.orderNumber}</bdi>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!disabled) mutation.mutate();
          }}
        >
          <fieldset
            disabled={mutation.isPending || readOnly}
            className="grid min-w-0 gap-4 sm:grid-cols-2"
          >
            {legacy && (
              <>
                <FormInput
                  label={ti("address")}
                  disabled={locked}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required={changes.address !== undefined}
                />
                <AdChoice
                  label={ti("adRecord")}
                  value={ad}
                  onChange={setAd}
                  ads={ads}
                  disabled={locked || !ads}
                  fallback={order.ad?.adName ?? undefined}
                  emptyLabel={initialAd ? undefined : ti("noLinkedAd")}
                />
                {adsError && <span role="alert">{ti("adsLoadError")}</span>}
              </>
            )}
            {(order.status !== "pending" ||
              order.isPaymentReceived == null) && (
              <PaymentChoice value={paid} onChange={setPaid} />
            )}
            {legacy && configured && admin && (
              <FormInput
                label={desk("admin")}
                ref={password}
                type="password"
                autoComplete="current-password"
                required
              />
            )}
            {legacy && (
              <p className="text-sm text-muted-foreground sm:col-span-2">
                {configured ? desk("separate") : desk("setup")}
              </p>
            )}
            {mutation.error && (
              <p role="alert" className="text-destructive sm:col-span-2">
                {mutation.error.message}
              </p>
            )}
            {!readOnly && (
              <Button
                className="justify-self-end sm:col-span-2"
                type="submit"
                disabled={disabled}
              >
                {mutation.isPending ? ti("saving") : ti("saveChanges")}
              </Button>
            )}
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}
