"use client";

import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";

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
import { getInventory, getProducts } from "@/lib/api";

export default function InventoryPage() {
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale();

  const productsQuery = useQuery({
    queryKey: ["products"],
    queryFn: getProducts,
  });
  const inventoryQuery = useQuery({
    queryKey: ["inventory"],
    queryFn: getInventory,
  });

  if (productsQuery.isError) {
    return (
      <ErrorState
        description={te("fetchProducts")}
        onRetry={() => void productsQuery.refetch()}
      />
    );
  }
  if (productsQuery.isPending || inventoryQuery.isPending) {
    return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ti("inventoryTitle")}
        description={ti("inventoryDescription")}
      />
      <Card>
        <CardHeader>
          <CardTitle>{ti("inventoryReadOnlyTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {ti("inventoryReadOnly")}
          </p>
          {inventoryQuery.isError && (
            <p role="alert" className="text-sm text-destructive">
              {ti("inventoryEndpointError")}
            </p>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{ti("productStock")}</CardTitle>
        </CardHeader>
        <CardContent>
          {productsQuery.data.length === 0 ? (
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
                  {productsQuery.data.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell>{product.id}</TableCell>
                      <TableCell>
                        {new Intl.NumberFormat(locale).format(product.stockQuantity)}
                      </TableCell>
                      <TableCell>
                        {product.isAvailable ? ti("available") : ti("unavailable")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
