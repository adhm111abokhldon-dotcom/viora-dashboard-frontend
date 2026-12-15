"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, ReceiptText, Trash2, Truck } from "lucide-react";
import { useParams } from "next/navigation";

import { Link, useRouter } from "@/i18n/navigation";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import { ProductThumbnail } from "@/components/ProductThumbnail";
import { deletePurchase, getPurchase, getInventory } from "@/lib/api";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { invalidatePurchase } from "@/lib/invalidate";
import { useAppToast } from "@/lib/toast";

export default function PurchaseDetailPage() {
  const t = useTranslations("purchases");
  const tc = useTranslations("common");
  const locale = useLocale();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const router = useRouter();
  const toast = useAppToast();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const deleteMutation = useMutation({
    mutationFn: () => deletePurchase(id),
    onSuccess: async () => {
      toast.success("purchaseDeleted");
      await invalidatePurchase(queryClient, "delete", id);
      router.push("/purchases");
    },
    onError: (error) => toast.error(error, "deletePurchase"),
  });

  const totals = useTranslations("orders");
  const inventory = useQuery({
    queryKey: ["inventory"],
    queryFn: getInventory,
    enabled: Number.isInteger(id) && id > 0,
  });
  const purchaseQuery = useQuery({
    queryKey: ["purchase", id],
    queryFn: () => getPurchase(id),
    enabled:
      Number.isInteger(id) &&
      id > 0 &&
      !deleteMutation.isPending &&
      !deleteMutation.isSuccess,
    staleTime: 60_000,
  });

  if (!Number.isInteger(id) || id < 1) {
    return <ErrorState description={t("notFound")} />;
  }

  if (purchaseQuery.isError && !purchaseQuery.data) {
    return (
      <ErrorState
        description={t("loadError")}
        onRetry={() => void purchaseQuery.refetch()}
      />
    );
  }

  if (purchaseQuery.isPending) {
    return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  }

  const purchase = purchaseQuery.data;
  const invoiceUrl = purchase.invoiceImageUrl ?? purchase.invoice;
  const stock = new Map(inventory.data?.map((p) => [p.id, p]));

  return (
    <div className="mx-auto w-full max-w-400 space-y-4 wrap-anywhere">
      <PageHeader
        title={t("detailTitle")}
        compact
        description={purchase.purchaseNumber ?? purchase.supplierName}
        actions={
          <>
            <Button variant="outline" render={<Link href="/purchases" />}>
              {t("back")}
            </Button>
            <Button render={<Link href={`/purchases/${purchase.id}/edit`} />}>
              {t("edit")}
            </Button>
            <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
              <Trash2 className="size-4" />
              {t("delete")}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 max-sm:[&>div:first-child]:col-span-2 gap-px rounded-lg border overflow-hidden bg-border sm:grid-cols-3">
        <StatCard
          compact
          label={totals("total")}
          icon={ReceiptText}
          tone="primary"
          value={
            purchase.totalCost == null
              ? "—"
              : formatCurrency(Number(purchase.totalCost), locale)
          }
        />
        <StatCard
          compact
          label={t("itemsTitle")}
          value={formatNumber(purchase.items.length, locale as "en" | "ar")}
          icon={Package}
        />
        <StatCard
          compact
          label={t("deliveryCost")}
          value={formatCurrency(
            Number(purchase.deliveryCost ?? 0),
            locale as "en" | "ar",
          )}
          icon={Truck}
          tone="primary"
        />
      </div>

      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">
            {t("detailTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
          <div>
            <p className="text-sm text-muted-foreground">{t("supplierName")}</p>
            <p className="mt-1 font-medium">{purchase.supplierName}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t("purchaseDate")}</p>
            <p className="mt-1 font-medium">
              {formatDate(purchase.purchaseDate, locale as "en" | "ar")}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t("deliveryCost")}</p>
            <p className="mt-1 font-medium">
              {purchase.deliveryCost === undefined
                ? "—"
                : formatCurrency(
                    Number(purchase.deliveryCost),
                    locale as "en" | "ar",
                  )}
            </p>
          </div>
          {purchase.notes && (
            <div>
              <p className="text-sm text-muted-foreground">{t("notes")}</p>
              <p className="mt-1 font-medium">{purchase.notes}</p>
            </div>
          )}
          {invoiceUrl && (
            <div>
              <p className="text-sm text-muted-foreground">{t("invoice")}</p>
              <a
                href={invoiceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("viewInvoice")}
              </a>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">
            {t("itemsTitle")}
          </CardTitle>
          <CardDescription>{t("totalUnavailable")}</CardDescription>
        </CardHeader>
        <CardContent>
          {purchase.items.length ? (
            <div className="divide-y">
              {purchase.items.map((item, index) => (
                <div
                  key={item.id ?? `${item.productId}-${index}`}
                  className="grid gap-2 py-4 sm:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))]"
                >
                  <div className="flex items-center gap-2">
                    <ProductThumbnail
                      urls={[
                        stock.get(item.productId)?.productImageUrl ?? "",
                      ].filter(Boolean)}
                      className="size-10"
                    />
                    <span className="font-medium">
                      {item.product?.name ??
                        stock.get(item.productId)?.name ??
                        t("productNameUnavailable")}
                    </span>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {t("quantity")}: {item.quantity}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {t("unitCost")}:{" "}
                    {formatCurrency(
                      Number(item.unitCost),
                      locale as "en" | "ar",
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={ReceiptText} title={t("noItems")} />
          )}
        </CardContent>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("delete")}</DialogTitle>
            <DialogDescription>{t("deleteConfirm")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose
              render={
                <Button variant="outline" disabled={deleteMutation.isPending} />
              }
            >
              {tc("cancel")}
            </DialogClose>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? tc("deleting") : tc("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
