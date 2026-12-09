"use client";

import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";

import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import PurchaseForm from "@/components/PurchaseForm";
import {
  getBackendProducts,
  getPurchaseById,
  updatePurchase,
  type CreatePurchaseData,
  type UpdatePurchaseData,
} from "@/lib/api";
import { useAppToast } from "@/lib/toast";

function toUpdateData(data: CreatePurchaseData): UpdatePurchaseData {
  const items: UpdatePurchaseData["items"] = [];
  for (const item of data.items) {
    if (item.productId === undefined) {
      throw new Error("New products cannot be added when editing a purchase.");
    }
    items.push({
      productId: item.productId,
      quantity: item.quantity,
      unitCost: item.unitCost,
    });
  }
  return {
    supplierName: data.supplierName,
    purchaseDate: data.purchaseDate,
    ...(data.notes ? { notes: data.notes } : {}),
    ...(data.deliveryCost !== undefined
      ? { deliveryCost: data.deliveryCost }
      : {}),
    items,
  };
}

export default function EditPurchasePage() {
  const t = useTranslations("purchases");
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const router = useRouter();
  const toast = useAppToast();
  const queryClient = useQueryClient();

  const purchaseQuery = useQuery({
    queryKey: ["purchase", id],
    queryFn: () => getPurchaseById(id),
    enabled: Number.isInteger(id) && id > 0,
    staleTime: 60_000,
  });
  const productsQuery = useQuery({
    queryKey: ["products", "backend-list"],
    queryFn: () => getBackendProducts(),
    staleTime: 5 * 60 * 1000,
  });

  const mutation = useMutation({
    mutationFn: (data: CreatePurchaseData) =>
      updatePurchase(id, toUpdateData(data)),
    onSuccess: async () => {
      toast.success("purchaseUpdated");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["purchase", id] }),
        queryClient.invalidateQueries({ queryKey: ["purchases"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
      router.push(`/purchases/${id}`);
    },
    onError: (error) => toast.error(error, "updatePurchase"),
  });

  if (!Number.isInteger(id) || id < 1) {
    return <ErrorState description={t("notFound")} />;
  }
  if (purchaseQuery.isError || productsQuery.isError) {
    return (
      <ErrorState
        description={t("loadError")}
        onRetry={() => {
          void purchaseQuery.refetch();
          void productsQuery.refetch();
        }}
      />
    );
  }
  if (purchaseQuery.isPending || productsQuery.isPending) {
    return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("edit")}
        description={t("detailTitle")}
        actions={
          <Button
            variant="outline"
            render={<Link href={`/purchases/${id}`} />}
          >
            {t("back")}
          </Button>
        }
      />
      <PurchaseForm
        products={productsQuery.data}
        initialPurchase={purchaseQuery.data}
        editing
        isSubmitting={mutation.isPending}
        onSubmit={(data) => mutation.mutate(data)}
      />
    </div>
  );
}
