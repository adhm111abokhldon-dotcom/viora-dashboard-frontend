"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Clock3, DollarSign, ReceiptText, Plus, CircleCheck, CircleDashed, PackageCheck, Wallet, X, ShoppingBag } from "lucide-react";
import { useReportRange } from "@/hooks/use-report-range";
import { DateRangePicker } from "@/components/DateRangePicker";
import { useCachedImages, ProductThumbnail } from "@/components/ProductThumbnail";
import { ListSearch, Metrics } from "@/components/ListControls";
import { AdChoice } from "@/components/SearchChoice";
import { Field, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { FilterSelect } from "@/components/FilterSelect";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/Pagination";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import OrderActions from "@/components/OrderActions";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import {
  getAds,
  getOrders,
  getSummaryReport,
  type OrderFilters,
  type OrderStatus,
} from "@/lib/api";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { toMetric } from "@/lib/metrics";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

export default function OrdersPage() {
  const t = useTranslations("orders");
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<OrderStatus | "">("");
  const range = useReportRange("max", () => setPage(1));
  const { from, to } = range.apiRange ?? {};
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
  const ads = useQuery({ queryKey: ["ads"], queryFn: getAds });
  const query = useQuery({
    queryKey: ["orders", filters],
    queryFn: () => getOrders(filters),
    placeholderData: keepPreviousData,
  });

  function clearFilters() {
    setSearchText("");
    setSearch("");
    setStatus("");
    range.selectPreset("max");
    setAdId("");
    setPayment("");
    setPage(1);
  }

  const hasFilters = Boolean(searchText || status || from || to || adId || payment);
  const overviewQuery = useQuery({
    queryKey: ["reports", "orders-overview"],
    queryFn: () => getSummaryReport({ range: "max" }),
  });
  const summary = overviewQuery.data?.summary;
  function countLabel(value: unknown) {
    const count = toMetric(value);
    return count === undefined ? "—" : formatNumber(count, locale);
  }
  const gross = toMetric(summary?.grossUnreceivedAmount);
  const netProfitValue = toMetric(summary?.netProfitAfterAdvertising);

  const ui = useTranslations("catalogUI");
  const images = useCachedImages();
  const columns = "xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1.2fr)_0.8fr_0.9fr_1fr_minmax(0,1fr)_2rem]";

  return (
    <div className="mx-auto max-w-400 space-y-5">
      <PageHeader compact title={t("title")} actions={
        <Button render={<Link href="/orders/add-order" />}><Plus />{t("newOrder")}</Button>
      } />
      <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{ui("allTime")}</p>
      <Metrics items={[
        { label: t("totalOrders"), value: countLabel(summary?.totalOrders), icon: ShoppingBag },
        { label: t("pending"), value: countLabel(summary?.pendingOrders), icon: Clock3 },
        { label: t("delivered"), value: countLabel(summary?.deliveredOrders), icon: PackageCheck },
        { label: ui("gross"), value: gross === undefined ? "—" : formatCurrency(gross, locale), icon: Wallet },
        { label: ui("net"), value: netProfitValue === undefined ? "—" : formatCurrency(netProfitValue, locale), icon: DollarSign,
          tone: !netProfitValue ? undefined : netProfitValue < 0 ? "destructive" : "success" },
      ]} />
      </div>
      {overviewQuery.isError && <p role="alert" className="text-sm text-destructive">{te("fetchReports")}</p>}
      <Card className="gap-0 overflow-hidden py-0">
        <div className="space-y-4 p-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{query.data ? ti("totalOrdersCount", { count: formatNumber(query.data.meta.total, locale) }) : t("allOrders")}</h2>
            {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={clearFilters}><X />{t("clearFilters")}</Button>}
            <div className="w-full sm:ms-auto sm:max-w-sm">
              <ListSearch label={ui("search")} value={searchText} onChange={setSearchText} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Field className="min-w-0">
              <FieldLabel>{ui("period")}</FieldLabel>
              <DateRangePicker value={range.activeWindow} onChange={range.selectCustom}
                onClear={() => range.selectPreset("max")} emptyLabel={ui("allTime")} className="h-9 min-w-0 [&>span]:truncate" />
            </Field>
            <FilterSelect<OrderStatus | "">
              label={ti("status")} value={status}
              options={[
                { value: "", label: ti("allStatuses") },
                { value: "pending", label: ti("pending") },
                { value: "delivered", label: ti("delivered") },
                { value: "cancelled", label: ti("cancelled") },
              ]}
              onChange={(value) => { setStatus(value); setPage(1); }} />
            <FilterSelect label={ui("payment")} value={payment}
              options={[
                { value: "", label: ti("all") },
                { value: "true", label: ui("paid") },
                { value: "false", label: ui("unpaid") },
              ]}
              onChange={(value) => { setPayment(value); setPage(1); }} />
            <AdChoice label={ui("ad")} value={adId} ads={ads.data} emptyLabel={ui("allAds")}
              className="min-w-0" disabled={ads.isPending}
              onChange={(value) => { setAdId(value); setPage(1); }} />
          </div>
          {ads.isError && <ErrorState description={te("fetchAdvertising")} onRetry={() => void ads.refetch()} />}
        </div>
        {query.isError ? (
          <ErrorState description={te("orders")} onRetry={() => void query.refetch()} />
        ) : query.isPending ? (
          <div className="m-5 h-72 animate-pulse rounded-lg bg-muted" aria-label={ti("loading")} />
        ) : !query.data.data.length ? (
          <EmptyState icon={ReceiptText} title={hasFilters ? t("emptyFiltered") : t("empty")} />
        ) : (
          <>
            <div className={cn("hidden items-center gap-3 border-y bg-muted px-5 py-3 text-xs font-medium text-muted-foreground xl:grid", columns)}>
              <span>{ui("order")}</span><span>{ui("customer")}</span><span>{ui("sales")}</span>
              <span>{ti("status")}</span><span>{ui("payment")}</span><span>{ui("ad")}</span>
              <span className="sr-only">{ti("actions")}</span>
            </div>
            <ul className="divide-y max-xl:border-t" aria-busy={query.isFetching}>
              {query.data.data.map((order) => {
                const ad = order.ad ?? ads.data?.find((item) => item.id === order.adId);
                const amount = order.items.reduce((sum, item) => sum + item.quantity * Number(item.unitSalePrice), 0) + Number(order.deliveryCharged);
                const additional = order.items.length - 1;
                const PaidIcon = order.isPaymentReceived ? CircleCheck : CircleDashed;
                return (
                  <li key={order.id} className={cn("grid grid-cols-[1fr_auto_auto] items-center gap-3 px-4 py-4 text-sm hover:bg-accent sm:px-5", columns)}>
                    <Link href={`/orders/${order.id}`} className="group flex min-w-0 items-center gap-3 rounded-md focus-visible:ring-2">
                      <span className="relative shrink-0">
                        <ProductThumbnail urls={order.items.flatMap(images)} className="size-11" />
                        {additional > 0 && <span dir="ltr" aria-label={ui("more", { count: additional })}
                          className="absolute -end-1.5 -bottom-1 rounded-full border-2 border-card bg-foreground px-1 text-[10px] leading-4 font-bold text-background">+{additional}</span>}
                      </span>
                      <span className="min-w-0">
                        <bdi title={order.orderId} className="block truncate font-semibold group-hover:underline">{order.orderNumber ?? `ORD-${order.id}`}</bdi>
                        <span className="text-xs text-muted-foreground">{formatDate(order.createdAt, locale)}</span>
                      </span>
                    </Link>
                    <div className="min-w-0 max-xl:col-span-2 max-xl:row-start-2">
                      <p className="truncate font-medium" title={order.customerName}>{order.customerName}</p>
                      <bdi dir="ltr" className="text-xs tabular-nums text-muted-foreground">{order.phone}</bdi>
                    </div>
                    <bdi dir="ltr" className="justify-self-start font-semibold tabular-nums max-xl:col-start-2 max-xl:row-start-1">{formatCurrency(amount, locale)}</bdi>
                    <StatusBadge status={order.status} className="max-xl:col-start-3 max-xl:row-start-2 max-xl:justify-self-end" />
                    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium max-xl:col-span-2 max-xl:col-start-2 max-xl:row-start-3 max-xl:justify-self-end",
                      order.isPaymentReceived ? "text-success" : "text-muted-foreground")}>
                      <PaidIcon className="size-4" />{order.isPaymentReceived ? ui("paid") : ui("unpaid")}
                    </span>
                    <div className="min-w-0 max-xl:col-start-1 max-xl:row-start-3">
                      {ad ? (
                        <Link href={`/advertising/${ad.id}`} className="block truncate rounded-sm underline underline-offset-4 hover:text-primary focus-visible:ring-2" title={ad.adName ?? undefined}>
                          {ad.adName || ad.externalAdId || ti("adDetailsTitle", { id: ad.id })}
                        </Link>
                      ) : <span className="text-muted-foreground">—</span>}
                    </div>
                    <div className="justify-self-end max-xl:col-start-3 max-xl:row-start-1"><OrderActions order={order} /></div>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center gap-4 border-t px-5 py-4">
              <FilterSelect label={ui("perPage")} value={limit} inline
                options={PAGE_SIZE_OPTIONS.map((value) => ({ value, label: String(value) }))}
                onChange={(value) => { setLimit(value); setPage(1); }} />
              <div className="min-w-52 flex-1 [&>div]:border-0 [&>div]:pt-0">
                <Pagination currentPage={query.data.meta.page} totalPages={Math.max(query.data.meta.totalPages, 1)}
                  hasPreviousPage={page > 1} hasNextPage={page < query.data.meta.totalPages}
                  onPrevious={() => setPage((current) => Math.max(1, current - 1))}
                  onNext={() => setPage((current) => current + 1)} isFetching={query.isFetching} />
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
