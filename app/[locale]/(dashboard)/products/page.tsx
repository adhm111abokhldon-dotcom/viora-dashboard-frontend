"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Boxes, Package, Plus, PencilLine } from "lucide-react";

import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import { Metrics, ListSearch } from "@/components/ListControls";
import { ProductThumbnail, productImages } from "@/components/ProductThumbnail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/Pagination";
import { RowNumber } from "@/components/ui/RowNumber";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { getInventory, getProductPage, type Product } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";

const PAGE_SIZE = 10;
const EMPTY_PRODUCTS: Product[] = [];

export default function ProductsPage() {
  const t = useTranslations("products");
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale();
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText.trim().toLocaleLowerCase());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const query = useQuery({
    queryKey: ["products", { page, limit: PAGE_SIZE, search }],
    queryFn: () =>
      getProductPage({ page, limit: PAGE_SIZE, search: search || undefined }),
    placeholderData: (previous) => previous,
  });
  const inventory = useQuery({
    queryKey: ["inventory"],
    queryFn: getInventory,
  });
  const stock = inventory.data;
  const units = stock?.reduce((sum, item) => sum + item.stockQuantity, 0);
  const lowStock = stock?.filter(
    (item) => item.stockStatus === "low_stock",
  ).length;
  const out = stock?.filter(
    (item) => item.stockStatus === "out_of_stock",
  ).length;
  const products = query.data?.data ?? EMPTY_PRODUCTS;
  const totalPages = query.data?.meta.totalPages ?? 1;

  const desk = useTranslations("salesDesk");
  const ui = useTranslations("catalogUI");
  const inventoryById = new Map(stock?.map((item) => [item.id, item]));
  const count = (value?: number) =>
    value == null ? "—" : formatNumber(value, locale);
  const columns = "md:grid-cols-[3rem_minmax(0,2.4fr)_1fr_0.85fr_1fr_5.5rem]";

  return (
    <div className="mx-auto max-w-400 space-y-5">
      <PageHeader
        compact
        title={t("title")}
        actions={
          <>
            <Button
              variant="outline"
              render={<Link href="/inventory?view=alerts" />}
            >
              <Boxes />
              {desk("stock")}
            </Button>
            <Button render={<Link href="/purchases/add-purchase" />}>
              <Plus />
              {ui("newProduct")}
            </Button>
          </>
        }
      />
      <Metrics
        items={[
          {
            label: search ? ui("matching") : t("totalProducts"),
            value: count(query.data?.meta.total),
            icon: Package,
          },
          { label: ui("units"), value: count(units), icon: Boxes },
          {
            label: t("lowStock"),
            value: count(lowStock),
            icon: AlertTriangle,
            tone: lowStock ? "warning" : undefined,
          },
          {
            label: t("outOfStock"),
            value: count(out),
            icon: AlertTriangle,
            tone: out ? "destructive" : undefined,
          },
        ]}
      />
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
          <h2 className="font-semibold">{t("catalog")}</h2>
          <div className="w-full sm:max-w-sm">
            <ListSearch
              label={ti("productSearch")}
              value={searchText}
              onChange={setSearchText}
            />
          </div>
        </div>
        {query.isError ? (
          <ErrorState
            description={te("products")}
            onRetry={() => void query.refetch()}
          />
        ) : query.isPending ? (
          <div
            className="m-5 h-72 animate-pulse rounded-lg bg-muted"
            aria-label={t("loading")}
          />
        ) : !products.length ? (
          <EmptyState
            icon={Package}
            title={search ? t("noMatch", { search }) : t("empty")}
          />
        ) : (
          <>
            <div
              className={cn(
                "hidden items-center gap-4 border-y bg-muted px-6 py-3 text-xs font-medium text-muted-foreground md:grid",
                columns,
              )}
            >
              <span className="text-center font-semibold text-foreground">
                {ui("sequence")}
              </span>
              <span>{ui("product")}</span>
              <span>{ui("price")}</span>
              <span>{ui("quantity")}</span>
              <span>{ui("stock")}</span>
              <span className="text-end">{ti("actions")}</span>
            </div>
            <ul
              className="divide-y max-md:border-t"
              aria-busy={query.isFetching}
            >
              {products.map((product, index) => {
                const item = inventoryById.get(product.id);
                const quantity = item?.stockQuantity ?? product.stockQuantity;
                const empty =
                  item?.stockStatus === "out_of_stock" || quantity === 0;
                const low = item?.stockStatus === "low_stock";
                const state = empty
                  ? t("outOfStock")
                  : low
                    ? t("lowStock")
                    : !product.isAvailable
                      ? ti("unavailable")
                      : t("inStock");
                return (
                  <li
                    key={product.id}
                    className={cn(
                      "grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-3 text-sm hover:bg-accent md:gap-4 md:px-6",
                      columns,
                    )}
                  >
                    <div className="col-span-2 flex min-w-0 items-center gap-3 md:contents">
                      <RowNumber
                        meta={query.data?.meta}
                        index={index}
                        className="inline-flex min-w-10 items-center justify-center rounded-md border bg-muted px-1 py-1 text-sm font-bold text-foreground"
                      />
                      <div className="flex min-w-0 items-center gap-3">
                        <ProductThumbnail
                          urls={productImages(product.images)}
                        />
                        <div className="min-w-0 text-start">
                          <Link
                            href={`/products/${product.slug}`}
                            dir="auto"
                            className="line-clamp-2 rounded-sm font-semibold wrap-anywhere hover:underline focus-visible:ring-2"
                            title={product.name}
                          >
                            {product.name}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                            <span className="truncate">{product.brand}</span>
                            <bdi>{product.productNumber}</bdi>
                            {product.isVisible === false && (
                              <span>{ui("hidden")}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    <bdi
                      dir="ltr"
                      className="justify-self-start font-semibold tabular-nums max-md:col-start-1 max-md:row-start-2"
                    >
                      {formatCurrency(Number(product.defaultSalePrice), locale)}
                    </bdi>
                    <Link
                      href={`/inventory?product=${product.id}`}
                      title={ti("inventoryMovements")}
                      className="font-semibold tabular-nums underline underline-offset-4 hover:text-primary max-md:col-start-2 max-md:row-start-2 max-md:text-xs"
                    >
                      <span className="md:hidden">{ui("quantity")} </span>
                      {count(quantity)}
                      <span className="sr-only">
                        {" "}
                        {ti("inventoryMovements")}
                      </span>
                    </Link>
                    <Badge
                      variant={
                        empty ? "negative" : low ? "warning" : "secondary"
                      }
                      className="max-md:justify-self-end"
                    >
                      {state}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      className="justify-self-end max-md:col-start-3 max-md:row-start-1"
                      render={<Link href={`/products/${product.slug}/edit`} />}
                    >
                      <PencilLine />
                      {t("actions.edit")}
                    </Button>
                  </li>
                );
              })}
            </ul>
            <div className="px-5 pb-4">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                hasPreviousPage={page > 1}
                hasNextPage={page < totalPages}
                onPrevious={() =>
                  setPage((current) => Math.max(1, current - 1))
                }
                onNext={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                isFetching={query.isFetching}
              />
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
