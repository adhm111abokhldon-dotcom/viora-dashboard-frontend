"use client";

import { ListSearch } from "@/components/ListControls";
import { ProductThumbnail } from "@/components/ProductThumbnail";
import { Button } from "@/components/ui/button";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Boxes, PackageCheck, PackageX } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ErrorState from "@/components/ErrorState";
import PageHeader from "@/components/PageHeader";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getInventory, getInventoryMovements } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import StatCard, { metricStrip } from "@/components/StatCard";
import { Pagination } from "@/components/ui/Pagination";
import { Badge } from "@/components/ui/badge";

export default function InventoryPage() {
  return (
    <Suspense>
      <InventoryRoute />
    </Suspense>
  );
}

function InventoryRoute() {
  const params = useSearchParams();
  const id = Number(params.get("product"));
  const showAlerts = params.get("view") === "alerts";
  return (
    <InventoryWorkspace
      key={`${id}-${showAlerts}`}
      showAlerts={showAlerts}
      product={Number.isSafeInteger(id) && id > 0 ? id : undefined}
    />
  );
}

function InventoryWorkspace({
  product,
  showAlerts,
}: {
  product?: number;
  showAlerts: boolean;
}) {
  const ui = useTranslations("analysisUI");
  const products = useTranslations("products");
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale() as "en" | "ar";
  const [movementPage, setMovementPage] = useState(1);

  const [search, setSearch] = useState("");
  const [alerts, setAlerts] = useState(showAlerts);
  const [selected, setSelected] = useState(product);
  const [history, setHistory] = useState(Boolean(product));
  const inventoryQuery = useQuery({
    queryKey: ["inventory"],
    queryFn: getInventory,
  });
  const movementsQuery = useQuery({
    queryKey: ["inventory", "movements", selected, movementPage],
    enabled: history,
    queryFn: () => getInventoryMovements(selected, movementPage, 20),
  });

  const rows = (inventoryQuery.data ?? []).filter(
    (item) =>
      (!alerts || item.stockStatus !== "in_stock") &&
      [item.name, item.productNumber]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const active = inventoryQuery.data?.find((item) => item.id === selected);
  return (
    <div className="mx-auto w-full max-w-400 space-y-4">
      <PageHeader
        compact
        title={ti("inventoryTitle")}
        actions={
          <div className="flex gap-2">
            <Button
              variant={history ? "outline" : "default"}
              aria-pressed={!history}
              onClick={() => setHistory(false)}
            >
              {ti("productStock")}
            </Button>
            <Button
              variant={history ? "default" : "outline"}
              aria-pressed={history}
              onClick={() => setHistory(true)}
            >
              {ti("inventoryMovements")}
            </Button>
          </div>
        }
      />
      {!history && (
        <div className="flex flex-col gap-2 rounded-lg border bg-card p-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <ListSearch
              label={ti("productName")}
              value={search}
              onChange={setSearch}
            />
          </div>
          <Button
            variant={alerts ? "default" : "outline"}
            aria-pressed={alerts}
            onClick={() => setAlerts(!alerts)}
          >
            {ti("lowStock")} / {ti("outOfStock")}
          </Button>
        </div>
      )}
      {!history &&
        (inventoryQuery.isError ? (
          <ErrorState
            description={te("fetchProducts")}
            onRetry={() => void inventoryQuery.refetch()}
          />
        ) : inventoryQuery.isPending ? (
          <div className="h-72 animate-pulse rounded-lg bg-muted" />
        ) : (
          <>
            {(() => {
              const stock = inventoryQuery.data;
              const low = stock.filter(
                (item) => item.stockStatus === "low_stock",
              ).length;
              const out = stock.filter(
                (item) => item.stockStatus === "out_of_stock",
              ).length;
              const units = stock.reduce(
                (sum, item) => sum + item.stockQuantity,
                0,
              );
              return (
                <div className={metricStrip}>
                  <StatCard
                    compact
                    label={products("totalProducts")}
                    value={formatNumber(stock.length, locale)}
                    icon={Boxes}
                    tone="primary"
                  />
                  <StatCard
                    compact
                    label={ti("stockUnits")}
                    value={formatNumber(units, locale)}
                    icon={PackageCheck}
                    tone="spend"
                  />
                  <StatCard
                    compact
                    label={ti("lowStock")}
                    value={formatNumber(low, locale)}
                    icon={AlertTriangle}
                    tone={low ? "warning" : "neutral"}
                  />
                  <StatCard
                    compact
                    label={ti("outOfStock")}
                    value={formatNumber(out, locale)}
                    icon={PackageX}
                    tone={out ? "destructive" : "neutral"}
                  />
                </div>
              );
            })()}
            <Card className="gap-0">
              <CardHeader className="border-b">
                <CardTitle className="text-base font-semibold">
                  {ti("productStock")}
                </CardTitle>
              </CardHeader>
              <CardContent className="px-2 sm:px-4 [&_td]:py-3 [&_th]:bg-muted">
                {rows.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    {ti("noProducts")}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{ti("productName")}</TableHead>
                          <TableHead>{ti("stockQuantity")}</TableHead>
                          <TableHead className="hidden sm:table-cell">
                            {ti("availability")}
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((product) => (
                          <TableRow key={product.id}>
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-2">
                                <ProductThumbnail
                                  urls={
                                    product.productImageUrl
                                      ? [product.productImageUrl]
                                      : []
                                  }
                                  className="size-10"
                                />
                                <div className="max-w-md whitespace-normal wrap-anywhere">
                                  {product.name}
                                  <small className="block text-muted-foreground">
                                    {product.productNumber ?? product.id}
                                    <span className="sm:hidden">
                                      {" "}
                                      ·{" "}
                                      {product.isAvailable
                                        ? ti("available")
                                        : ti("unavailable")}
                                    </span>
                                  </small>
                                  <Button
                                    className="h-auto whitespace-normal p-0 text-xs"
                                    variant="link"
                                    onClick={() => {
                                      setSelected(product.id);
                                      setMovementPage(1);
                                      setHistory(true);
                                      window.scrollTo(0, 0);
                                    }}
                                  >
                                    {ti("inventoryMovements")}
                                  </Button>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  product.stockStatus === "out_of_stock"
                                    ? "destructive"
                                    : product.stockStatus === "low_stock"
                                      ? "warning"
                                      : "secondary"
                                }
                              >
                                {formatNumber(product.stockQuantity, locale)}{" "}
                                {product.stockStatus === "low_stock"
                                  ? ui("low")
                                  : product.stockStatus === "out_of_stock"
                                    ? ui("out")
                                    : ""}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              {product.isAvailable
                                ? ti("available")
                                : ti("unavailable")}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ))}
      {history && (
        <Card id="movements" className="scroll-mt-16">
          {selected && (
            <Button
              className="mx-4 w-fit max-w-[90%] truncate"
              variant="outline"
              onClick={() => {
                setSelected(undefined);
                setMovementPage(1);
              }}
            >
              {active?.name ?? selected} × {ti("all")}
            </Button>
          )}
          <CardHeader className="border-b">
            <CardTitle className="text-base font-semibold">
              {ti("inventoryMovements")}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            {movementsQuery.isPending ? (
              <div className="h-32 animate-pulse rounded-md bg-muted" />
            ) : movementsQuery.isError ? (
              <ErrorState
                description={te("inventory")}
                onRetry={() => void movementsQuery.refetch()}
              />
            ) : movementsQuery.data.data.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {ti("noMovements")}
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{ti("movementType")}</TableHead>
                        <TableHead>{ti("productName")}</TableHead>
                        <TableHead>{ti("movementQuantity")}</TableHead>
                        <TableHead>{ti("createdAt")}</TableHead>
                        <TableHead>{ti("reference")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {movementsQuery.data.data.map((movement) => (
                        <TableRow key={movement.id}>
                          <TableCell className="font-medium">
                            {ti(`movementTypes.${movement.type}`)}
                          </TableCell>
                          <TableCell>
                            {movement.product?.name ?? `#${movement.productId}`}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                movement.quantityChange < 0
                                  ? "outline"
                                  : "secondary"
                              }
                            >
                              {movement.quantityChange > 0 ? "+" : ""}
                              {formatNumber(movement.quantityChange, locale)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {formatDate(movement.createdAt, locale)}
                          </TableCell>
                          <TableCell>
                            {movement.referenceId ?? movement.reason ?? "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="mt-4">
                  <Pagination
                    currentPage={movementsQuery.data.meta.page}
                    totalPages={movementsQuery.data.meta.totalPages}
                    hasPreviousPage={movementPage > 1}
                    hasNextPage={
                      movementPage < movementsQuery.data.meta.totalPages
                    }
                    onPrevious={() =>
                      setMovementPage((page) => Math.max(1, page - 1))
                    }
                    onNext={() =>
                      setMovementPage((page) =>
                        Math.min(movementsQuery.data.meta.totalPages, page + 1),
                      )
                    }
                    isFetching={movementsQuery.isFetching}
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
