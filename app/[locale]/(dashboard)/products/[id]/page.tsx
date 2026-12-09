"use client";

import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import { getProductBySlug } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";

export default function ProductDetailPage() {
  const { id: slug } = useParams<{ id: string }>();
  const locale = useLocale();
  const ti = useTranslations("integration");
  const te = useTranslations("errors");

  const query = useQuery({
    queryKey: ["product", slug],
    queryFn: () => getProductBySlug(slug),
    enabled: Boolean(slug),
  });

  if (query.isPending) {
    return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  }
  if (query.isError) {
    return (
      <ErrorState
        description={te("fetchProduct")}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const product = query.data;
  return (
    <div className="mx-auto w-full max-w-400 space-y-7">
      <PageHeader
        title={product.name}
        description={product.productNumber ?? product.slug}
        actions={
          <>
            <Button variant="outline" render={<Link href="/products" />}>
              {ti("backToProducts")}
            </Button>
            <Button render={<Link href={`/products/${product.slug}/edit`} />}>
              {ti("editProduct")}
            </Button>
          </>
        }
      />
      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">{ti("productDetails")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label={ti("brand")} value={product.brand || "—"} />
          <Detail
            label={ti("salePrice")}
            value={formatCurrency(Number(product.defaultSalePrice), locale as "en" | "ar")}
          />
          <Detail
            label={ti("costPrice")}
            value="—"
          />
          <Detail
            label={ti("stock")}
            value="—"
          />
          <Detail
            label={ti("visibility")}
            value="—"
          />
          <Detail
            label={ti("availability")}
            value={product.isAvailable ? ti("available") : ti("unavailable")}
          />
          {product.size !== null && product.size !== undefined && (
            <Detail
              label={ti("size")}
              value={`${formatNumber(product.size, locale as "en" | "ar")} ${product.sizeUnit ?? ""}`.trim()}
            />
          )}
          {product.shortDescription && (
            <Detail label={ti("shortDescription")} value={product.shortDescription} />
          )}
          {product.description && (
            <Detail label={ti("description")} value={product.description} />
          )}
          {product.benefits && (
            <Detail label={ti("benefits")} value={product.benefits} />
          )}
          {product.ingredients && (
            <Detail label={ti("ingredients")} value={product.ingredients} />
          )}
          {product.howToUse && (
            <Detail label={ti("howToUse")} value={product.howToUse} />
          )}
        </CardContent>
      </Card>
      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">{ti("productImages")}</CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          {product.images.length ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {product.images.map((image, index) => (
                <li key={typeof image === "string" ? image : (image.id ?? index)} className="rounded-md border p-3 text-sm">
                  {typeof image === "string" ? (
                    <a href={image} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                      {ti("image")} #{formatNumber(index + 1, locale as "en" | "ar")}
                    </a>
                  ) : (
                    ti("imageRecord", {
                      id: image.id ?? index + 1,
                      type: image.type ?? "detail",
                      order: image.sortOrder ?? index,
                    })
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{ti("noImages")}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
