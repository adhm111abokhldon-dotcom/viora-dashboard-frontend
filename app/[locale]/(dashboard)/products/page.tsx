"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ImageIcon, Package, Plus, Search } from "lucide-react";

import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/Pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import { getProducts, type Product } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";

const PAGE_SIZE = 10;
const LOW_STOCK_THRESHOLD = 10;
const EMPTY_PRODUCTS: Product[] = [];

export default function ProductsPage() {
  const t = useTranslations("products");
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale() as "en" | "ar";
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
    queryKey: ["products"],
    queryFn: getProducts,
  });
  const products = query.data ?? EMPTY_PRODUCTS;
  const filteredProducts = useMemo(() => {
    if (!search) {
      return products;
    }
    return products.filter((product) =>
      [
        product.name,
        product.productNumber,
        product.brand,
        product.slug,
        product.shortDescription,
        product.description,
      ]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLocaleLowerCase().includes(search)),
    );
  }, [products, search]);
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const visibleProducts = filteredProducts.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );
  const totalStock = products.reduce((sum, product) => sum + product.stockQuantity, 0);
  const lowOrOutOfStock = products.filter(
    (product) => product.stockQuantity <= LOW_STOCK_THRESHOLD,
  ).length;

  return (
    <div className="mx-auto w-full max-w-400 space-y-7">
      <PageHeader
        title={t("title")}
        description={ti("productsDescription")}
        actions={
          <Button variant="outline" render={<Link href="/products/add-product" />}>
            <Plus className="size-4" />
            {t("add")}
          </Button>
        }
      />

      {query.isSuccess && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            label={t("totalProducts")}
            value={formatNumber(products.length, locale)}
            icon={Package}
            tone="primary"
          />
          <StatCard
            label={t("totalStock")}
            value={formatNumber(totalStock, locale)}
            icon={Package}
            tone="success"
          />
          <StatCard
            label={t("lowOutOfStock")}
            value={formatNumber(lowOrOutOfStock, locale)}
            hint={t("outOfStock")}
            icon={AlertTriangle}
            tone={lowOrOutOfStock > 0 ? "warning" : "default"}
          />
        </div>
      )}

      <Card className="shadow-none">
        <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">{t("catalog")}</CardTitle>
            <CardDescription>{ti("productsCatalogNote")}</CardDescription>
          </div>
          <label className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder={ti("productSearch")}
              aria-label={ti("productSearch")}
              className="ps-9"
            />
          </label>
        </CardHeader>
        <CardContent className="pt-5">
          {query.isError && !query.data ? (
            <ErrorState
              description={te("products")}
              onRetry={() => void query.refetch()}
            />
          ) : query.isPending ? (
            <div className="space-y-3" aria-label={t("loading")}>
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="h-14 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              icon={Package}
              title={search ? t("noMatch", { search: searchText }) : t("empty")}
              description={search ? undefined : ti("noProducts")}
            />
          ) : (
            <>
              {query.isError && (
                <p role="status" className="mb-3 text-sm text-destructive">
                  {te("products")}
                </p>
              )}
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>{t("tableProduct")}</TableHead>
                    <TableHead>{t("productNumber")}</TableHead>
                    <TableHead>{ti("brand")}</TableHead>
                    <TableHead>{t("tablePrice")}</TableHead>
                    <TableHead>{t("tableCost")}</TableHead>
                    <TableHead>{t("tableStock")}</TableHead>
                    <TableHead>{ti("visibility")}</TableHead>
                    <TableHead>{ti("availability")}</TableHead>
                    <TableHead className="text-end">{ti("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleProducts.map((product) => {
                    const stockTone =
                      product.stockQuantity === 0
                        ? "destructive"
                        : product.stockQuantity <= LOW_STOCK_THRESHOLD
                          ? "secondary"
                          : "outline";
                    return (
                      <TableRow key={product.id}>
                        <TableCell>
                          <div className="flex min-w-0 items-center gap-3">
                            <div
                              className="flex size-11 shrink-0 items-center justify-center rounded-md border bg-muted text-muted-foreground"
                              aria-hidden="true"
                            >
                              <ImageIcon className="size-5" />
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={`/products/${product.slug}`}
                                className="font-medium hover:underline"
                              >
                                {product.name}
                              </Link>
                              <p className="truncate text-xs text-muted-foreground">
                                {product.slug}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{product.productNumber ?? product.id}</TableCell>
                        <TableCell>{product.brand || "—"}</TableCell>
                        <TableCell>{formatCurrency(Number(product.defaultSalePrice), locale)}</TableCell>
                        <TableCell>{formatCurrency(Number(product.costPrice), locale)}</TableCell>
                        <TableCell>
                          <Badge variant={stockTone}>
                            {formatNumber(product.stockQuantity, locale)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={product.isVisible ? "default" : "outline"}>
                            {product.isVisible ? ti("visible") : ti("hidden")}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={product.isAvailable ? "secondary" : "destructive"}>
                            {product.isAvailable ? t("inStock") : t("outOfStock")}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-end">
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              render={<Link href={`/products/${product.slug}`} />}
                            >
                              {t("actions.view")}
                            </Button>
                            <Button
                              size="sm"
                              render={<Link href={`/products/${product.slug}/edit`} />}
                            >
                              {t("actions.edit")}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                hasPreviousPage={page > 1}
                hasNextPage={page < totalPages}
                onPrevious={() => setPage((current) => Math.max(1, current - 1))}
                onNext={() => setPage((current) => Math.min(totalPages, current + 1))}
                isFetching={query.isFetching}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
