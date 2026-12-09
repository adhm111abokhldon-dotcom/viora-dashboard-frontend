"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";

import EditProductForm from "@/components/EditProductForm";
import ErrorState from "@/components/ErrorState";
import ProductsLoading from "@/components/ProductsLoading";
import { getProductBySlug } from "@/lib/api";
import { apiErrorMessage } from "@/lib/errors";

export default function EditProductPage() {
  const te = useTranslations("errors");

  const params = useParams<{ id: string }>();
  const productId = params.id;

  const {
    data: product,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["product", productId],
    queryFn: () => getProductBySlug(productId),
    enabled: Boolean(productId),
  });

  if (isLoading) {
    return <ProductsLoading />;
  }

  if (isError || !product) {
    return (
      <ErrorState
        description={apiErrorMessage(error, te, te("productNotFound"))}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <EditProductForm product={product} />
  );
}
