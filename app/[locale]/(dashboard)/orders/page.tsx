"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock3, DollarSign, ReceiptText, Search, ShoppingBag } from "lucide-react";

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
import OrderActions from "@/components/OrderActions";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import StatusBadge from "@/components/StatusBadge";
import {
  cancelOrder,
  deliverOrder,
  getOrders,
  getSummaryReport,
  type OrderFilters,
  type OrderStatus,
} from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";
import { useAppToast } from "@/lib/toast";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

export default function OrdersPage() {
  const t = useTranslations("orders");
  const tr = useTranslations("reports");
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const toast = useAppToast();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [adId, setAdId] = useState("");
  const [payment, setPayment] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const filters: OrderFilters = {
    page,
    limit,
    search: search || undefined,
    status: status || undefined,
    from: from || undefined,
    to: to || undefined,
    adId: adId ? Number(adId) : undefined,
    isPaymentReceived:
      payment === "" ? undefined : payment === "true",
  };
  const query = useQuery({
    queryKey: ["orders", filters],
    queryFn: () => getOrders(filters),
    placeholderData: keepPreviousData,
  });

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: number;
      action: "deliver" | "cancel";
    }) => (action === "deliver" ? deliverOrder(id) : cancelOrder(id)),
    onSuccess: async (_order, variables) => {
      toast.success(
        variables.action === "deliver" ? "orderMarkedDelivered" : "orderCancelled",
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["order"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["advertisingPerformance"] }),
      ]);
    },
    onError: (error) => toast.error(error, "updateOrderStatus"),
  });

  function clearFilters() {
    setSearchText("");
    setSearch("");
    setStatus("");
    setFrom("");
    setTo("");
    setAdId("");
    setPayment("");
    setPage(1);
  }

  const hasFilters = Boolean(searchText || status || from || to || adId || payment);
  const appLocale = locale as "en" | "ar";
  const overviewQuery = useQuery({
    queryKey: ["reports", "orders-overview"],
    queryFn: () => getSummaryReport({ range: "max" }),
  });
  const netProfitValue = overviewQuery.data
    ? Number(overviewQuery.data.summary.netProfitAfterAdvertising)
    : Number.NaN;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button render={<Link href="/orders/add-order" />}>
            {t("newOrder")}
          </Button>
        }
      />
      {overviewQuery.isSuccess && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t("totalOrders")}
            value={formatNumber(overviewQuery.data.summary.totalOrders, appLocale)}
            icon={ShoppingBag}
            tone="primary"
          />
          <StatCard
            label={t("pending")}
            value={formatNumber(overviewQuery.data.summary.pendingOrders, appLocale)}
            icon={Clock3}
            tone="warning"
          />
          <StatCard
            label={t("delivered")}
            value={formatNumber(overviewQuery.data.summary.deliveredOrders, appLocale)}
            icon={ReceiptText}
            tone="success"
          />
          <StatCard
            label={tr("netProfitAfterAds")}
            value={Number.isFinite(netProfitValue) ? formatCurrency(netProfitValue, appLocale) : "—"}
            icon={DollarSign}
            tone={netProfitValue < 0 ? "destructive" : "success"}
          />
        </div>
      )}
      {overviewQuery.isError && (
        <p role="alert" className="text-sm text-destructive">{te("fetchReports")}</p>
      )}
      <Card className="shadow-none">
        <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle>{t("allOrders")}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {ti("ordersServerFiltering")}
            </p>
          </div>
          <label className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder={ti("orderSearch")}
              aria-label={ti("orderSearch")}
              className="ps-9"
            />
          </label>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{ti("status")}</span>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-2.5"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as OrderStatus | "");
                  setPage(1);
                }}
              >
                <option value="">{ti("allStatuses")}</option>
                <option value="pending">{ti("pending")}</option>
                <option value="delivered">{ti("delivered")}</option>
                <option value="cancelled">{ti("cancelled")}</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{ti("from")}</span>
              <Input type="date" value={from} onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }} />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{ti("to")}</span>
              <Input type="date" value={to} onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }} />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{ti("adId")}</span>
              <Input
                type="number"
                min="1"
                step="1"
                value={adId}
                onChange={(event) => {
                  setAdId(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{ti("payment")}</span>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-2.5"
                value={payment}
                onChange={(event) => {
                  setPayment(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">{ti("all")}</option>
                <option value="true">{ti("received")}</option>
                <option value="false">{ti("notReceived")}</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">{ti("pageSize")}</span>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-2.5"
                value={limit}
                onChange={(event) => {
                  setLimit(Number(event.target.value));
                  setPage(1);
                }}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </label>
          </div>
          {hasFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              {t("clearFilters")}
            </Button>
          )}

          {query.isError && !query.data ? (
            <ErrorState
              description={te("orders")}
              onRetry={() => void query.refetch()}
            />
          ) : query.isPending ? (
            <div className="space-y-3 py-4" aria-label={ti("loading")}>
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="h-12 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
          ) : query.data.data.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title={hasFilters ? t("emptyFiltered") : t("empty")}
              description={!hasFilters ? ti("ordersEmptyDescription") : undefined}
            />
          ) : (
            <>
              {query.isError && (
                <p role="status" className="text-sm text-destructive">
                  {te("orders")}
                </p>
              )}
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{ti("orderNumber")}</TableHead>
                      <TableHead>{t("tableCustomer")}</TableHead>
                        <TableHead>{t("tableItems")}</TableHead>
                        <TableHead>{t("tableTotal")}</TableHead>
                      <TableHead>{ti("phone")}</TableHead>
                      <TableHead>{ti("status")}</TableHead>
                      <TableHead>{ti("payment")}</TableHead>
                      <TableHead>{ti("adRecord")}</TableHead>
                      <TableHead>{ti("createdAt")}</TableHead>
                      <TableHead className="text-end">{ti("actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {query.data.data.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell>
                          <Link
                            href={`/orders/${order.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            #{order.orderNumber ?? `ORD-${order.id}`}
                          </Link>
                          <div className="text-xs text-muted-foreground">
                            {order.orderId}
                          </div>
                        </TableCell>
                        <TableCell>{order.customerName}</TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {formatNumber(order.items.reduce((sum, item) => sum + item.quantity, 0), appLocale)}
                          </div>
                          <div className="max-w-40 truncate text-xs text-muted-foreground">
                            {order.items
                              .map((item) => item.productName ?? item.product?.name)
                              .filter((name): name is string => Boolean(name))
                              .slice(0, 2)
                              .join(", ") || "—"}
                          </div>
                        </TableCell>
                        <TableCell className="font-semibold tabular-nums">
                          {formatCurrency(
                            order.items.reduce(
                              (sum, item) => sum + item.quantity * Number(item.unitSalePrice),
                              0,
                            ) + Number(order.deliveryCharged),
                            appLocale,
                          )}
                        </TableCell>
                        <TableCell>{order.phone}</TableCell>
                        <TableCell><StatusBadge status={order.status} /></TableCell>
                        <TableCell>
                          {order.isPaymentReceived ? ti("received") : ti("notReceived")}
                        </TableCell>
                        <TableCell>
                          {(order.ad?.id ?? order.adId) ? (
                            <div>
                              <Link
                                href={`/advertising/${order.ad?.id ?? order.adId}`}
                                className="hover:underline"
                              >
                                {order.ad?.adName ?? order.ad?.externalAdId ?? ti("adRecord")}
                              </Link>
                              <p className="text-xs text-muted-foreground">
                                {ti("adDetailsTitle", { id: formatNumber(order.ad?.id ?? order.adId ?? 0, appLocale) })}
                              </p>
                            </div>
                          ) : "—"}
                        </TableCell>
                        <TableCell>
                          {new Date(order.createdAt).toLocaleDateString(locale)}
                        </TableCell>
                        <TableCell className="text-end">
                          <OrderActions
                            order={order}
                            isUpdating={statusMutation.isPending}
                            onDeliver={(id) => statusMutation.mutate({ id, action: "deliver" })}
                            onCancel={(id) => statusMutation.mutate({ id, action: "cancel" })}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="space-y-3 md:hidden">
                {query.data.data.map((order) => {
                  const quantity = order.items.reduce((sum, item) => sum + item.quantity, 0);
                  const total =
                    order.items.reduce(
                      (sum, item) => sum + item.quantity * Number(item.unitSalePrice),
                      0,
                    ) + Number(order.deliveryCharged);
                  return (
                    <div key={order.id} className="rounded-lg border bg-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link href={`/orders/${order.id}`} className="font-semibold text-primary hover:underline">
                            #{order.orderNumber ?? `ORD-${order.id}`}
                          </Link>
                          <p className="truncate text-sm">{order.customerName}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{order.phone}</p>
                        </div>
                        <OrderActions
                          order={order}
                          isUpdating={statusMutation.isPending}
                          onDeliver={(id) => statusMutation.mutate({ id, action: "deliver" })}
                          onCancel={(id) => statusMutation.mutate({ id, action: "cancel" })}
                        />
                      </div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                        <div>
                          <p className="text-sm font-semibold tabular-nums">
                            {formatCurrency(total, appLocale)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatNumber(quantity, appLocale)} · {new Date(order.createdAt).toLocaleDateString(locale)}
                          </p>
                        </div>
                        <StatusBadge status={order.status} />
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                        <span>
                          {order.isPaymentReceived ? ti("received") : ti("notReceived")}
                        </span>
                        {(order.ad?.id ?? order.adId) ? (
                          <div className="text-end">
                            <Link href={`/advertising/${order.ad?.id ?? order.adId}`} className="hover:underline">
                              {order.ad?.adName ?? order.ad?.externalAdId ?? ti("adRecord")}
                            </Link>
                            <p>#{formatNumber(order.ad?.id ?? order.adId ?? 0, appLocale)}</p>
                          </div>
                        ) : (
                          <span>—</span>
                        )}
                      </div>
                    </div>
                  );
                })}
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
              <p className="text-xs text-muted-foreground">
                {ti("totalOrdersCount", { count: formatNumber(query.data.meta.total, appLocale) })}
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
