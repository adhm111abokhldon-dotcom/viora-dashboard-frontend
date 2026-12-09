"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DollarSign, Package, ReceiptText, Trash2, Truck } from "lucide-react";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import {
  deletePurchase,
  getPurchase,
  type Purchase,
} from "@/lib/api";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { useAppToast } from "@/lib/toast";

function purchaseTotal(purchase: Purchase): number {
  return (
    purchase.items.reduce(
      (total, item) => total + item.quantity * Number(item.unitCost),
      0,
    ) + Number(purchase.deliveryCost ?? 0)
  );
}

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

  const purchaseQuery = useQuery({
    queryKey: ["purchase", id],
    queryFn: () => getPurchase(id),
    enabled: Number.isInteger(id) && id > 0,
    staleTime: 60_000,
  });

  const deleteMutation = useMutation({
    mutationFn: () => deletePurchase(id),
    onSuccess: async () => {
      toast.success("purchaseDeleted");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["purchases"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
      router.push("/purchases");
    },
    onError: (error) => toast.error(error, "deletePurchase"),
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

  return (
    <div className="mx-auto w-full max-w-400 space-y-7">
      <PageHeader
        title={`${t("detailTitle")} #${purchase.id}`}
        description={purchase.supplierName}
        actions={
          <>
            <Button variant="outline" render={<Link href="/purchases" />}>
              {t("back")}
            </Button>
            <Button
              variant="outline"
              render={<Link href={`/purchases/${purchase.id}/edit`} />}
            >
              {t("edit")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => setConfirmOpen(true)}
            >
              <Trash2 className="size-4" />
              {t("delete")}
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label={t("total")}
          value={formatCurrency(purchaseTotal(purchase), locale as "en" | "ar")}
          icon={DollarSign}
          tone="primary"
        />
        <StatCard
          label={t("itemsTitle")}
          value={formatNumber(purchase.items.length, locale as "en" | "ar")}
          icon={Package}
        />
        <StatCard
          label={t("deliveryCost")}
          value={formatCurrency(Number(purchase.deliveryCost ?? 0), locale as "en" | "ar")}
          icon={Truck}
          tone="default"
        />
      </div>

      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">{t("detailTitle")}</CardTitle>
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
                : formatCurrency(Number(purchase.deliveryCost), locale as "en" | "ar")}
            </p>
          </div>
          {purchase.notes && (
            <div>
              <p className="text-sm text-muted-foreground">{t("notes")}</p>
              <p className="mt-1 font-medium">{purchase.notes}</p>
            </div>
          )}
          {purchase.invoice && (
            <div>
              <p className="text-sm text-muted-foreground">{t("invoice")}</p>
              <a
                href={purchase.invoice}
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
          <CardTitle className="text-base font-semibold">{t("itemsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {purchase.items.length ? (
            <div className="divide-y">
              {purchase.items.map((item, index) => (
                <div
                  key={item.id ?? `${item.productId}-${index}`}
                  className="grid gap-2 py-4 sm:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]"
                >
                  <div className="flex items-center gap-2">
                    <ReceiptText className="size-4 text-muted-foreground" />
                    <span className="font-medium">
                      {item.product?.name ??
                        `${t("productId")} ${item.productId}`}
                    </span>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {t("quantity")}: {item.quantity}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {t("unitCost")}:{" "}
                    {formatCurrency(Number(item.unitCost), locale as "en" | "ar")}
                  </div>
                  <div className="text-sm font-medium tabular-nums">
                    {t("lineTotal")}:{" "}
                    {formatCurrency(item.quantity * Number(item.unitCost), locale as "en" | "ar")}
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
