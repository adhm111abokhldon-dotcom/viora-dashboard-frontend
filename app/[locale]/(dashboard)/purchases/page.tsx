"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ReceiptText, Search } from "lucide-react";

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
import { getPurchaseList } from "@/lib/api";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

export default function PurchasesPage() {
  const t = useTranslations("purchases");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [supplier, setSupplier] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [productId, setProductId] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const query = useQuery({
    queryKey: [
      "purchases",
      { page, limit, search, supplier, from, to, productId },
    ],
    queryFn: () =>
      getPurchaseList({
        page,
        limit,
        search: search || undefined,
        supplier: supplier.trim() || undefined,
        from: from || undefined,
        to: to || undefined,
        productId: productId ? Number(productId) : undefined,
      }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  function resetFilters() {
    setSearchText("");
    setSearch("");
    setSupplier("");
    setFrom("");
    setTo("");
    setProductId("");
    setPage(1);
  }

  const hasFilters = Boolean(searchText || supplier || from || to || productId);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button render={<Link href="/purchases/add-purchase" />}>
            {t("add")}
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle>{t("listTitle")}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {t("listDescription")}
            </p>
          </div>
          <label className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className="ps-9"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">{t("productFilter")}</span>
            <Input
              type="number"
              min="1"
              step="1"
              value={productId}
              onChange={(event) => {
                setProductId(event.target.value);
                setPage(1);
              }}
            />
          </label>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{t("supplier")}</span>
              <Input
                value={supplier}
                onChange={(event) => {
                  setSupplier(event.target.value);
                  setPage(1);
                }}
                placeholder={t("supplierPlaceholder")}
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{t("from")}</span>
              <Input
                type="date"
                value={from}
                onChange={(event) => {
                  setFrom(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{t("to")}</span>
              <Input
                type="date"
                value={to}
                onChange={(event) => {
                  setTo(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{t("pageSize")}</span>
              <select
                className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                value={limit}
                onChange={(event) => {
                  setLimit(Number(event.target.value));
                  setPage(1);
                }}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {hasFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
              {t("clearFilters")}
            </Button>
          )}

          {query.isError && !query.data ? (
            <ErrorState
              description={t("loadError")}
              onRetry={() => void query.refetch()}
            />
          ) : query.isPending ? (
            <div className="space-y-3 py-4" aria-label={tc("loading")}>
              {Array.from({ length: 5 }, (_, index) => (
                <div
                  key={index}
                  className="h-12 animate-pulse rounded-md bg-muted"
                />
              ))}
            </div>
          ) : query.data.data.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title={hasFilters ? t("emptyFiltered") : t("empty")}
              description={!hasFilters ? t("emptyDescription") : undefined}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("number")}</TableHead>
                      <TableHead>{t("supplier")}</TableHead>
                      <TableHead>{t("date")}</TableHead>
                      <TableHead>{t("items")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {query.data.data.map((purchase) => (
                      <TableRow key={purchase.id}>
                        <TableCell>
                          <Link
                            href={`/purchases/${purchase.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            #{purchase.id}
                          </Link>
                        </TableCell>
                        <TableCell>{purchase.supplierName}</TableCell>
                        <TableCell>
                          {new Date(purchase.purchaseDate).toLocaleDateString(
                            locale,
                          )}
                        </TableCell>
                        <TableCell>{purchase.items.length}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                currentPage={query.data.meta.page}
                totalPages={Math.max(query.data.meta.totalPages, 1)}
                hasPreviousPage={query.data.meta.page > 1}
                hasNextPage={query.data.meta.page < query.data.meta.totalPages}
                onPrevious={() => setPage((current) => Math.max(1, current - 1))}
                onNext={() => setPage((current) => current + 1)}
                isFetching={query.isFetching}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
