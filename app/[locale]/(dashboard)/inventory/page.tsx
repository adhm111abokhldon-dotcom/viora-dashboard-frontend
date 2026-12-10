"use client";

import { useState } from "react";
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
import StatCard from "@/components/StatCard";
import { Pagination } from "@/components/ui/Pagination";
import { Badge } from "@/components/ui/badge";

export default function InventoryPage() {
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale() as "en" | "ar";
  const [movementPage, setMovementPage] = useState(1);

  const inventoryQuery = useQuery({
    queryKey: ["inventory"],
    queryFn: getInventory,
  });
  const movementsQuery = useQuery({
    queryKey: ["inventory", "movements", movementPage],
    queryFn: () => getInventoryMovements(undefined, movementPage, 20),
  });

  if (inventoryQuery.isError) {
    return (
      <ErrorState
        description={te("fetchProducts")}
        onRetry={() => void inventoryQuery.refetch()}
      />
    );
  }
  if (inventoryQuery.isPending) {
    return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  }

  return (
    <div className="mx-auto w-full max-w-400 space-y-7">
      <PageHeader
        title={ti("inventoryTitle")}
        description={ti("inventoryDescription")}
      />
      {(() => {
        const stock = inventoryQuery.data;
        const low = stock.filter(
          (item) => item.stockStatus === "low_stock",
        ).length;
        const out = stock.filter(
          (item) => item.stockStatus === "out_of_stock",
        ).length;
        const units = stock.reduce((sum, item) => sum + item.stockQuantity, 0);
        return (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={ti("productCount")}
              value={formatNumber(stock.length, locale)}
              icon={Boxes}
              tone="primary"
            />
            <StatCard
              label={ti("stockUnits")}
              value={formatNumber(units, locale)}
              icon={PackageCheck}
              tone="success"
            />
            <StatCard
              label={ti("lowStock")}
              value={formatNumber(low, locale)}
              icon={AlertTriangle}
              tone={low ? "warning" : "success"}
            />
            <StatCard
              label={ti("outOfStock")}
              value={formatNumber(out, locale)}
              icon={PackageX}
              tone={out ? "destructive" : "success"}
            />
          </div>
        );
      })()}
      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">
            {ti("productStock")}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          {inventoryQuery.data.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {ti("noProducts")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{ti("productName")}</TableHead>
                    <TableHead>{ti("productId")}</TableHead>
                    <TableHead>{ti("stockQuantity")}</TableHead>
                    <TableHead>{ti("availability")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventoryQuery.data.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell className="font-medium">
                        {product.name}
                      </TableCell>
                      <TableCell>{product.id}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            product.stockStatus === "out_of_stock"
                              ? "destructive"
                              : product.stockStatus === "low_stock"
                                ? "outline"
                                : "secondary"
                          }
                        >
                          {formatNumber(product.stockQuantity, locale)}
                        </Badge>
                      </TableCell>
                      <TableCell>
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
      <Card className="shadow-none">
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
    </div>
  );
}
