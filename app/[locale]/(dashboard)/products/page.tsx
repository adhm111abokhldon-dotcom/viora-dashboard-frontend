"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Package, Search } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import { getProducts, searchProducts } from "@/lib/api";

const PAGE_SIZE = 10;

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
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const query = useQuery({
    queryKey: ["products", search],
    queryFn: () => (search ? searchProducts(search) : getProducts()),
  });

  const products = query.data ?? [];
  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const visibleProducts = products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const numberFormat = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={ti("productsDescription")} />

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle>{t("catalog")}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {ti("productsCatalogNote")}
            </p>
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
        <CardContent>
          {query.isError && !query.data ? (
            <ErrorState
              description={te("products")}
              onRetry={() => void query.refetch()}
            />
          ) : query.isPending ? (
            <div className="space-y-3 py-4" aria-label={t("loading")}>
              {Array.from({ length: 5 }, (_, index) => (
                <div
                  key={index}
                  className="h-12 animate-pulse rounded-md bg-muted"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={Package}
              title={search ? t("noMatch", { search }) : t("empty")}
              description={search ? undefined : ti("noProducts")}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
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
                    {visibleProducts.map((product) => (
                      <TableRow key={product.id}>
                        <TableCell className="font-medium">
                          <Link
                            href={`/products/${product.slug}`}
                            className="hover:underline"
                          >
                            {product.name}
                          </Link>
                        </TableCell>
                        <TableCell>
                          {product.productNumber ?? product.id}
                        </TableCell>
                        <TableCell>{product.brand || "—"}</TableCell>
                        <TableCell>
                          {numberFormat.format(Number(product.defaultSalePrice))}
                        </TableCell>
                        <TableCell>
                          {numberFormat.format(Number(product.costPrice))}
                        </TableCell>
                        <TableCell>{numberFormat.format(product.stockQuantity)}</TableCell>
                        <TableCell>
                          {product.isVisible
                            ? ti("visible")
                            : ti("hidden")}
                        </TableCell>
                        <TableCell>
                          {product.isAvailable
                            ? t("inStock")
                            : t("outOfStock")}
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
                              render={
                                <Link
                                  href={`/products/${product.slug}/edit`}
                                />
                              }
                            >
                              {t("actions.edit")}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                hasPreviousPage={page > 1}
                hasNextPage={page < totalPages}
                onPrevious={() => setPage((current) => Math.max(1, current - 1))}
                onNext={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                isFetching={query.isFetching}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
