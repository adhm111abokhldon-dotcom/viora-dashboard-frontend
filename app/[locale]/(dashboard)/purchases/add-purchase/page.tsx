"use client";

import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import PurchaseForm from "@/components/PurchaseForm";
import {
  createPurchase,
  getBackendProducts,
  type CreatePurchaseData,
} from "@/lib/api";
import { useAppToast } from "@/lib/toast";

export default function AddPurchasePage() {
  const t = useTranslations("purchases");
  const router = useRouter();
  const toast = useAppToast();
  const queryClient = useQueryClient();

  const productsQuery = useQuery({
    queryKey: ["products", "backend-list"],
    queryFn: () => getBackendProducts(),
    staleTime: 5 * 60 * 1000,
  });

  const mutation = useMutation({
    mutationFn: ({
      data,
      invoice,
    }: {
      data: CreatePurchaseData;
      invoice?: File;
    }) => createPurchase(data, invoice),
    onSuccess: async () => {
      toast.success("purchaseCreated");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["purchases"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
      router.push("/purchases");
    },
    onError: (error) => toast.error(error, "createPurchase"),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("addTitle")}
        description={t("addDescription")}
        actions={
          <Button variant="outline" render={<Link href="/purchases" />}>
            {t("back")}
          </Button>
        }
      />
      {productsQuery.isError ? (
        <ErrorState
          description={t("productsLoadError")}
          onRetry={() => void productsQuery.refetch()}
        />
      ) : productsQuery.isPending ? (
        <div className="space-y-4" aria-label={t("loadingProducts")}>
          <div className="h-32 animate-pulse rounded-xl bg-muted" />
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
        </div>
      ) : (
        <PurchaseForm
          products={productsQuery.data}
          isSubmitting={mutation.isPending}
          onSubmit={(data, invoice) => mutation.mutate({ data, invoice })}
        />
      )}
    </div>
  );
}
