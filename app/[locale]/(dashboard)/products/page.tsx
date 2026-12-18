"use client";

import { useEffect, useState } from "react";
import { storeLabel } from "@/lib/product-storefront";
import { useLocale, useTranslations } from "next-intl";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Boxes,
  Package,
  Plus,
  PencilLine,
  Ellipsis,
  Trash2,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { invalidateProducts } from "@/lib/invalidate";
import { useAppToast } from "@/lib/toast";
import { apiErrorMessage } from "@/lib/errors";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import CatalogSummary from "@/components/CatalogSummary";
import { ListSearch } from "@/components/ListControls";
import { ProductThumbnail, productImages } from "@/components/ProductThumbnail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/Pagination";
import { RowNumber } from "@/components/ui/RowNumber";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import {
  ApiError,
  deleteProduct,
  getProductPage,
  type InventoryStockStatus,
  type Product,
} from "@/lib/api";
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
  const [stockStatus, setStockStatus] = useState<InventoryStockStatus>();
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText.trim().toLocaleLowerCase());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const query = useQuery({
    queryKey: ["products", { page, limit: PAGE_SIZE, search, stockStatus }],
    queryFn: () =>
      getProductPage({
        page,
        limit: PAGE_SIZE,
        stockStatus,
        search: search || undefined,
      }),
    placeholderData: (previous) => previous,
  });
  const products = query.data?.data ?? EMPTY_PRODUCTS;
  const totalPages = query.data?.meta.totalPages ?? 1;

  const common = useTranslations("common");
  const toast = useAppToast();
  const client = useQueryClient();
  const [selected, setSelected] = useState<Product | null>(null);
  const archive = useMutation({
    mutationFn: deleteProduct,
    onSuccess: async () => {
      setSelected(null);
      toast.success("productDeleted");
      if (products.length === 1 && page > 1) setPage(page - 1);
      await invalidateProducts(client);
    },
  });
  const desk = useTranslations("salesDesk");
  const meta = useTranslations("storeMeta");
  const ui = useTranslations("catalogUI");
  const filters = [
    { value: undefined, label: ui("all") },
    { value: "in_stock", label: ui("healthy") },
    { value: "low_stock", label: t("lowStock") },
    { value: "out_of_stock", label: t("outOfStock") },
  ] as const;
  const columns =
    "lg:grid-cols-[minmax(0,2.3fr)_minmax(6rem,1fr)_minmax(6rem,1fr)_minmax(7rem,1fr)_minmax(7rem,1fr)_2.5rem]";
  const reset = () => {
    setSearchText("");
    setSearch("");
    setStockStatus(undefined);
    setPage(1);
  };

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
            <Button render={<Link href="/products/add-product" />}>
              <Plus />
              {ui("newProduct")}
            </Button>
          </>
        }
      />
      <CatalogSummary />
      <Card className="gap-0 overflow-hidden rounded-xl py-0">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">{t("catalog")}</h2>
            {query.data && (
              <Badge variant="secondary" aria-live="polite">
                <span className="sr-only">{ui("results")} </span>
                {formatNumber(query.data.meta.total, locale)}
              </Badge>
            )}
          </div>
          <div className="w-full sm:max-w-sm">
            <ListSearch
              label={ui("catalogSearch")}
              value={searchText}
              onChange={setSearchText}
            />
          </div>
          <div
            role="group"
            aria-label={ui("stock")}
            className="grid w-full grid-cols-2 items-center gap-1.5 sm:flex sm:flex-wrap"
          >
            {filters.map(({ value, label }) => (
              <Button
                key={value ?? "all"}
                size="sm"
                variant={stockStatus === value ? "default" : "ghost"}
                aria-pressed={stockStatus === value}
                title={value === "low_stock" ? ui("lowHint") : undefined}
                className="h-9 rounded-full px-3"
                onClick={() => {
                  setStockStatus(value);
                  setPage(1);
                }}
              >
                {label}
              </Button>
            ))}
            {(search || stockStatus) && (
              <Button
                size="sm"
                variant="link"
                className="col-span-full sm:ms-auto"
                onClick={reset}
              >
                {ui("reset")}
              </Button>
            )}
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
            title={
              search
                ? t("noMatch", { search })
                : stockStatus
                  ? ui("empty")
                  : t("empty")
            }
          />
        ) : (
          <>
            <div
              className={cn(
                "hidden items-center gap-3 border-y bg-muted/60 px-5 py-3 text-xs font-medium text-muted-foreground lg:grid",
                columns,
              )}
            >
              <span>{ui("product")}</span>
              <span>{ui("unitCost")}</span>
              <span>{ui("price")}</span>
              <span>{ui("quantity")}</span>
              <span>{ui("stockValue")}</span>
              <span className="sr-only">{ti("actions")}</span>
            </div>
            <ul
              className="divide-y max-lg:border-t"
              aria-busy={query.isFetching}
            >
              {products.map((product, index) => {
                const quantity = product.stockQuantity;
                const cost =
                  product.costPrice == null ? null : Number(product.costPrice);
                const value =
                  cost == null || quantity == null
                    ? null
                    : (Math.round(cost * 100) * quantity) / 100;
                const empty = quantity === 0;
                const low = quantity != null && quantity > 0 && quantity <= 10;
                const status = empty
                  ? t("outOfStock")
                  : low
                    ? t("lowStock")
                    : t("inStock");
                return (
                  <li
                    key={product.id}
                    className={cn(
                      "grid grid-cols-3 items-center gap-3 px-4 py-4 text-sm transition-colors hover:bg-accent/40 sm:px-5 lg:py-3",
                      columns,
                    )}
                  >
                    <div className="col-span-full flex min-w-0 items-center gap-3 pe-11 lg:col-span-1 lg:pe-0 max-lg:row-start-1">
                      <RowNumber
                        meta={query.data?.meta}
                        index={index}
                        className="hidden xl:block"
                      />
                      <ProductThumbnail
                        urls={productImages(product.images)}
                        className="size-12 rounded-xl"
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/products/${product.slug}`}
                          dir="auto"
                          className="line-clamp-2 font-semibold wrap-anywhere hover:underline"
                          title={product.name}
                        >
                          {product.name}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <bdi>{product.productNumber}</bdi>
                          {product.brand && (
                            <span className="truncate">{product.brand}</span>
                          )}
                          {product.category && (
                            <bdi>{storeLabel(meta, product.category)}</bdi>
                          )}
                          {product.isFeatured && (
                            <span className="text-primary">
                              {meta("isFeatured")}
                            </span>
                          )}
                          {product.isBestSeller && (
                            <span className="text-amber-600 dark:text-amber-400">
                              {meta("isBestSeller")}
                            </span>
                          )}
                          {product.isVisible === false && (
                            <span className="rounded bg-muted px-1.5 py-0.5">
                              {ui("hidden")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {[
                      { label: ui("unitCost"), amount: cost },
                      {
                        label: ui("price"),
                        amount: Number(product.defaultSalePrice),
                      },
                      { label: ui("stockValue"), amount: value },
                    ].map(({ label, amount }, i) => (
                      <div
                        key={label}
                        className={cn(
                          "min-w-0 tabular-nums wrap-anywhere",
                          i === 2 && "font-semibold lg:col-start-5",
                          "max-lg:row-start-2",
                        )}
                      >
                        <span className="mb-1 block text-xs font-normal text-muted-foreground lg:hidden">
                          {label}
                        </span>
                        <bdi dir="ltr">
                          {amount == null
                            ? "—"
                            : formatCurrency(amount, locale)}
                        </bdi>
                      </div>
                    ))}
                    <Link
                      href={`/inventory?product=${product.id}`}
                      title={ti("inventoryMovements")}
                      className="flex items-center gap-2 hover:underline max-lg:col-span-full max-lg:row-start-3 max-lg:justify-between lg:col-start-4 lg:row-start-1 lg:flex-wrap"
                    >
                      <span className="font-semibold tabular-nums">
                        <span className="font-normal text-muted-foreground lg:hidden">
                          {ui("quantity")}{" "}
                        </span>
                        {quantity == null
                          ? "—"
                          : formatNumber(quantity, locale)}
                      </span>
                      <Badge
                        variant={
                          empty ? "negative" : low ? "warning" : "success"
                        }
                      >
                        {status}
                      </Badge>
                      <span className="sr-only">
                        {ti("inventoryMovements")}
                      </span>
                    </Link>
                    <div className="justify-self-end max-lg:col-start-3 max-lg:row-start-1 lg:col-start-6 lg:row-start-1">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon-lg"
                              aria-label={
                                t("actions.aria") + " " + product.name
                              }
                            />
                          }
                        >
                          <Ellipsis />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            render={
                              <Link href={`/products/${product.slug}/edit`} />
                            }
                          >
                            <PencilLine />
                            {t("actions.edit")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => {
                              archive.reset();
                              setSelected(product);
                            }}
                          >
                            <Trash2 />
                            {t("actions.delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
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
                onFirst={() => setPage(1)}
                onLast={() => setPage(totalPages)}
                isFetching={query.isFetching}
              />
            </div>
          </>
        )}
      </Card>
      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open && !archive.isPending) setSelected(null);
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{t("deleteTitle")}</DialogTitle>
            <DialogDescription className="wrap-anywhere">
              {t("deleteConfirm", { name: selected?.name ?? "" })}
            </DialogDescription>
          </DialogHeader>
          {archive.isError && (
            <p role="alert" className="text-sm text-destructive">
              {archive.error instanceof ApiError && archive.error.status === 409
                ? t("pendingArchive")
                : apiErrorMessage(archive.error, te, te("deleteProduct"))}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={archive.isPending}
              onClick={() => setSelected(null)}
            >
              {common("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={!selected || archive.isPending}
              onClick={() => {
                if (selected && !archive.isPending)
                  archive.mutate(selected.slug);
              }}
            >
              {archive.isPending ? t("actions.deleting") : t("actions.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
