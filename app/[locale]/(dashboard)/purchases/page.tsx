"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ReceiptText } from "lucide-react";
import { useReportRange } from "@/hooks/use-report-range";
import { PeriodControl } from "@/components/PeriodControl";
import { ListSearch } from "@/components/ListControls";
import { Field, FieldLabel } from "@/components/ui/field";
import { ProductThumbnail } from "@/components/ProductThumbnail";
import { FilterSelect } from "@/components/FilterSelect";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/Pagination";
import { RowNumber } from "@/components/ui/RowNumber";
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
import { SearchChoice } from "@/components/SearchChoice";
import { getInventory } from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { getPurchases } from "@/lib/api";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

export default function PurchasesPage() {
  const t = useTranslations("purchases");
  const order = useTranslations("orders");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [supplier, setSupplier] = useState("");
  const range = useReportRange("max", () => setPage(1));
  const { from, to } = range.apiRange ?? {};
  const inventory = useQuery({
    queryKey: ["inventory"],
    queryFn: getInventory,
  });
  const ti = useTranslations("integration");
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
      getPurchases({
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
    range.selectPreset("max");
    setProductId("");
    setPage(1);
  }

  const stock = new Map(inventory.data?.map((p) => [p.id, p]));
  const images = (items: { productId: number }[]) =>
    items.flatMap((item) => stock.get(item.productId)?.productImageUrl || []);
  const hasFilters = Boolean(searchText || supplier || from || to || productId);

  return (
    <div className="mx-auto w-full max-w-400 space-y-4">
      <PageHeader
        title={t("title")}
        compact
        actions={
          <Button render={<Link href="/purchases/add-purchase" />}>
            {t("add")}
          </Button>
        }
      />

      <Card className="shadow-none">
        <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">
              {t("listTitle")}
            </CardTitle>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1 basis-52">
              <ListSearch
                label={t("searchPlaceholder")}
                value={searchText}
                onChange={setSearchText}
              />
            </div>
            <PeriodControl range={range} />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field>
              <FieldLabel htmlFor="supplier">{t("supplier")}</FieldLabel>
              <Input
                id="supplier"
                value={supplier}
                onChange={(event) => {
                  setSupplier(event.target.value);
                  setPage(1);
                }}
                placeholder={t("supplierPlaceholder")}
              />
            </Field>
            {inventory.isError ? (
              <label>
                {t("productFilter")}
                <Input
                  type="number"
                  min="1"
                  value={productId}
                  onChange={(e) => {
                    setProductId(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
            ) : (
              <SearchChoice
                label={ti("productName")}
                className="min-w-0"
                disabled={inventory.isPending}
                value={productId}
                onChange={(id) => {
                  setProductId(id);
                  setPage(1);
                }}
                options={[
                  { value: "", label: ti("all") },
                  ...(inventory.data ?? []).map((p) => ({
                    value: String(p.id),
                    label: p.name + " · " + (p.productNumber ?? p.id),
                  })),
                ]}
              />
            )}
            <FilterSelect
              label={t("pageSize")}
              value={limit}
              options={PAGE_SIZE_OPTIONS.map((value) => ({
                value,
                label: String(value),
              }))}
              onChange={(value) => {
                setLimit(value);
                setPage(1);
              }}
            />
          </div>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
            >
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
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-text-sidebar-accent-foreground">
                      <TableHead>{t("supplier")}</TableHead>
                      <TableHead>{t("date")}</TableHead>
                      <TableHead>{t("items")}</TableHead>
                      <TableHead>{t("deliveryCost")}</TableHead>
                      <TableHead>{order("total")}</TableHead>
                      <TableHead>{t("invoice")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {query.data.data.map((purchase, index) => (
                      <TableRow key={purchase.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <RowNumber meta={query.data?.meta} index={index} />
                            <ProductThumbnail
                              urls={images(purchase.items)}
                              className="size-10"
                            />
                            <div className="max-w-xs whitespace-normal wrap-anywhere">
                              <Link
                                href={`/purchases/${purchase.id}`}
                                className="font-medium text-primary hover:underline"
                              >
                                {purchase.supplierName}
                              </Link>
                              {purchase.purchaseNumber && (
                                <p className="text-xs text-muted-foreground">
                                  {purchase.purchaseNumber}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {formatDate(purchase.purchaseDate, locale)}
                        </TableCell>
                        <TableCell>
                          {formatNumber(
                            purchase.items.length,
                            locale as "en" | "ar",
                          )}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {purchase.deliveryCost === undefined
                            ? "—"
                            : formatCurrency(
                                Number(purchase.deliveryCost),
                                locale as "en" | "ar",
                              )}
                        </TableCell>
                        <TableCell className="font-semibold tabular-nums">
                          {purchase.totalCost == null
                            ? "—"
                            : formatCurrency(
                                Number(purchase.totalCost),
                                locale,
                              )}
                        </TableCell>
                        <TableCell>
                          {(purchase.invoiceImageUrl ?? purchase.invoice) ? (
                            <a
                              href={
                                purchase.invoiceImageUrl ??
                                purchase.invoice ??
                                undefined
                              }
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary underline-offset-4 hover:underline"
                            >
                              {t("invoice")}
                            </a>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="space-y-3 md:hidden">
                {query.data.data.map((purchase, index) => (
                  <div key={purchase.id} className="border-b py-3">
                    <div className="flex items-start justify-between gap-3">
                      <RowNumber meta={query.data?.meta} index={index} />
                      <ProductThumbnail
                        urls={images(purchase.items)}
                        className="size-10"
                      />
                      <div className="min-w-0 flex-1 wrap-anywhere">
                        <Link
                          href={`/purchases/${purchase.id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {purchase.supplierName}
                        </Link>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatDate(purchase.purchaseDate, locale)}
                        </p>
                      </div>
                      <div className="max-w-32 text-end">
                        {purchase.totalCost != null && (
                          <bdi className="block font-bold">
                            {formatCurrency(Number(purchase.totalCost), locale)}
                          </bdi>
                        )}
                        {purchase.deliveryCost !== undefined && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {t("deliveryCost")}:{" "}
                            {formatCurrency(
                              Number(purchase.deliveryCost),
                              locale as "en" | "ar",
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t pt-3 text-sm">
                      <span className="text-muted-foreground">
                        {formatNumber(
                          purchase.items.length,
                          locale as "en" | "ar",
                        )}{" "}
                        {t("items").toLowerCase()}
                      </span>
                      {(purchase.invoiceImageUrl ?? purchase.invoice) && (
                        <a
                          href={
                            purchase.invoiceImageUrl ??
                            purchase.invoice ??
                            undefined
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary hover:underline"
                        >
                          {t("invoice")}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <Pagination
                currentPage={query.data.meta.page}
                totalPages={Math.max(query.data.meta.totalPages, 1)}
                hasPreviousPage={query.data.meta.page > 1}
                hasNextPage={query.data.meta.page < query.data.meta.totalPages}
                onPrevious={() =>
                  setPage((current) => Math.max(1, current - 1))
                }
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
