"use client";

import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import { productImages, ProductThumbnail } from "@/components/ProductThumbnail";
import { getProductBySlug } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";

export default function ProductDetailPage() {
  const { id: slug } = useParams<{ id: string }>();
  const ui = useTranslations("catalogUI");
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
  const uiImages = productImages(product.images);
  return (
    <div className="mx-auto w-full max-w-400 space-y-4 wrap-anywhere">
      <div className="flex items-center gap-4 rounded-lg border bg-card p-4">
        <ProductThumbnail urls={uiImages} className="size-16 sm:size-24" />
        <div className="min-w-0 flex-1">
          <PageHeader
            compact
            title={product.name}
            description={product.productNumber ?? product.slug}
            actions={
              <>
                <Button variant="outline" render={<Link href="/products" />}>
                  {ti("backToProducts")}
                </Button>
                <Button
                  render={<Link href={`/products/${product.slug}/edit`} />}
                >
                  {ti("editProduct")}
                </Button>
              </>
            }
          />
        </div>
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card>
          <CardHeader className="border-b">
            <CardTitle className="text-base font-semibold">
              {ti("productDetails")}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Detail label={ti("brand")} value={product.brand || "—"} />
            <Detail
              label={ti("salePrice")}
              value={formatCurrency(
                Number(product.defaultSalePrice),
                locale as "en" | "ar",
              )}
            />
            <Detail
              label={ti("costPrice")}
              value={
                product.costPrice == null
                  ? "—"
                  : formatCurrency(Number(product.costPrice), locale)
              }
            />
            <Detail
              label={ti("stock")}
              value={
                product.stockQuantity == null
                  ? "—"
                  : formatNumber(product.stockQuantity, locale)
              }
            />
            <Detail
              label={ti("visibility")}
              value={
                product.isVisible == null
                  ? "—"
                  : ui(product.isVisible ? "visible" : "hidden")
              }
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
              <Detail
                label={ti("shortDescription")}
                value={product.shortDescription}
              />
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
            <CardTitle className="text-base font-semibold">
              {ti("productImages")}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {uiImages.length ? (
              <ul className="flex flex-wrap gap-3">
                {uiImages.map((url, index) => (
                  <li key={index}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={ti("image") + " " + (index + 1)}
                    >
                      <ProductThumbnail urls={[url]} className="size-24" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{ti("noImages")}</p>
            )}
          </CardContent>
        </Card>
      </div>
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
