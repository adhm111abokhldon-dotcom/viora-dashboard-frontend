"use client";

import { useLocale, useTranslations } from "next-intl";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import ErrorState from "@/components/ErrorState";
import JsonDataView from "@/components/JsonDataView";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import {
  getOrders,
  getSalesByDayReport,
  getSummaryReport,
  type JsonValue,
} from "@/lib/api";

export default function DashboardPage() {
  const t = useTranslations("dashboard");
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale();

  const summaryQuery = useQuery({
    queryKey: ["reports", "dashboard-summary", "today"],
    queryFn: () => getSummaryReport({ range: "today" }),
  });
  const salesQuery = useQuery({
    queryKey: ["reports", "dashboard-sales", "last-7-days"],
    queryFn: () => getSalesByDayReport({ range: "last-7-days" }),
  });
  const ordersQuery = useQuery({
    queryKey: ["orders", { page: 1, limit: 5 }],
    queryFn: () => getOrders({ page: 1, limit: 5 }),
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={ti("dashboardDescription")} />
      <div className="grid gap-6 xl:grid-cols-2">
        <DataCard
          title={ti("todayBusinessSummary")}
          query={summaryQuery}
          error={te("fetchDashboard")}
          empty={ti("notAvailable")}
        />
        <DataCard
          title={t("salesOverview")}
          query={salesQuery}
          error={te("fetchDashboard")}
          empty={ti("notAvailable")}
        />
      </div>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle>{t("recentOrders")}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {ti("recentOrdersFromApi")}
            </p>
          </div>
          <Button variant="outline" render={<Link href="/orders" />}>
            {t("viewAll")}
          </Button>
        </CardHeader>
        <CardContent>
          {ordersQuery.isPending ? (
            <div className="h-40 animate-pulse rounded-md bg-muted" />
          ) : ordersQuery.isError ? (
            <ErrorState
              description={te("fetchDashboard")}
              onRetry={() => void ordersQuery.refetch()}
            />
          ) : ordersQuery.data.data.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {ti("noOrders")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{ti("orderNumber")}</TableHead>
                    <TableHead>{ti("customerName")}</TableHead>
                    <TableHead>{ti("createdAt")}</TableHead>
                    <TableHead>{ti("status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ordersQuery.data.data.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium">
                        #{order.orderNumber} · {order.orderId}
                      </TableCell>
                      <TableCell>{order.customerName}</TableCell>
                      <TableCell>
                        {new Date(order.createdAt).toLocaleDateString(locale)}
                      </TableCell>
                      <TableCell><StatusBadge status={order.status} /></TableCell>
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

function DataCard({
  title,
  query,
  error,
  empty,
}: {
  title: string;
  query: UseQueryResult<JsonValue, Error>;
  error: string;
  empty: string;
}) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        {query.isPending ? (
          <div className="h-32 animate-pulse rounded-md bg-muted" />
        ) : query.isError ? (
          <p role="alert" className="text-sm text-destructive">{error}</p>
        ) : (
          <JsonDataView value={query.data} emptyLabel={empty} />
        )}
      </CardContent>
    </Card>
  );
}
