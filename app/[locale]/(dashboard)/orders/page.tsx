"use client";

import { CircleCheck, Clock3 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ReceiptText, Plus, SlidersHorizontal, X } from "lucide-react";
import { formatWindow } from "@/lib/date-range";
import { CollectionState } from "@/components/CollectionState";
import { useReportRange } from "@/hooks/use-report-range";
import { DateRangePicker } from "@/components/DateRangePicker";
import { orderImages, ProductThumbnail } from "@/components/ProductThumbnail";
import { ListSearch } from "@/components/ListControls";
import { AdChoice } from "@/components/SearchChoice";
import { Field, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { FilterSelect } from "@/components/FilterSelect";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/Pagination";
import { RowNumber } from "@/components/ui/RowNumber";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import OrderActions from "@/components/OrderActions";

import StatusBadge from "@/components/StatusBadge";
import {
  getAds,
  getOrders,
  getSummaryReport,
  type CollectionSummary,
  type OrderFilters,
  type OrderStatus,
} from "@/lib/api";
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatProfit,
} from "@/lib/format";
import { savedSummary } from "@/lib/order-draft";
import { profitClass } from "@/components/StatCard";
import { toMetric } from "@/lib/metrics";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

export default function OrdersPage() {
  return (
    <Suspense>
      <QueueRoute />
    </Suspense>
  );
}

function QueueRoute() {
  const view = useSearchParams().get("view") ?? "";
  return <OrdersQueue key={view} view={view} />;
}

function CollectionCard({
  received,
  active,
  summary,
  loading,
  onToggle,
}: {
  received: boolean;
  active: boolean;
  summary: CollectionSummary | undefined;
  loading: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("salesDesk");
  const locale = useLocale();
  const gross = toMetric(summary?.amount);
  const courierCost = toMetric(summary?.deliveryCostTotal);
  // Display only. Keep the cached customer totals intact for other consumers.
  const amount =
    gross === undefined || courierCost === undefined
      ? undefined
      : (Math.round(gross * 100) - Math.round(courierCost * 100)) / 100;
  const Icon = received ? CircleCheck : Clock3;
  return (
    <Card
      className={cn(
        "min-w-0 gap-0 p-0",
        active && (received ? "border-success" : "border-warning"),
      )}
    >
      <button
        type="button"
        aria-pressed={active}
        onClick={onToggle}
        className={cn(
          "flex h-full cursor-pointer flex-col items-start gap-1 p-3 text-start hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5",
          active &&
            (received
              ? "bg-success-muted hover:bg-success-muted"
              : "bg-warning-muted hover:bg-warning-muted"),
        )}
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          <span
            className={cn(
              "grid size-7 place-items-center rounded-lg",
              received
                ? "bg-success text-success-foreground"
                : "bg-warning text-warning-foreground",
            )}
          >
            <Icon aria-hidden className="size-4" />
          </span>
          {t(received ? "paid" : "unpaid")}
        </span>
        {amount !== undefined ? (
          <bdi
            dir="ltr"
            className={cn(
              "max-w-full text-xl font-bold tabular-nums wrap-anywhere sm:text-3xl",
              received ? "text-success" : "text-warning",
            )}
          >
            {amount < 0 ? "−" : ""}
            {formatCurrency(Math.abs(amount), locale)}
          </bdi>
        ) : (
          <span className="text-sm text-muted-foreground">
            {loading ? "…" : t("amountMissing")}
          </span>
        )}
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {summary
            ? t("collectionCount", { count: summary.count })
            : loading
              ? "…"
              : "—"}
        </span>
      </button>
    </Card>
  );
}

function OrdersQueue({ view }: { view: string }) {
  const desk = useTranslations("salesDesk");
  const [expanded, setExpanded] = useState(false);
  const op = useTranslations("operations");
  const t = useTranslations("orders");
  const ti = useTranslations("integration");
  const te = useTranslations("errors");
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<OrderStatus | "">(
    view === "pending" ? "pending" : view === "due" ? "delivered" : "",
  );
  const range = useReportRange("max", () => setPage(1));
  const { from, to } = range.apiRange ?? {};
  const [adId, setAdId] = useState("");
  const [payment, setPayment] = useState(view === "due" ? "false" : "");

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
    isPaymentReceived: payment === "" ? undefined : payment === "true",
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

  const hasFilters = Boolean(
    searchText || status || from || to || adId || payment,
  );
  const overviewQuery = useQuery({
    queryKey: ["reports", "orders-overview"],
    queryFn: () => getSummaryReport({ range: "max" }),
  });
  const summary = overviewQuery.data?.summary;
  const gross = toMetric(summary?.grossUnreceivedAmount);
  const collectionSelected = status === "delivered" && payment !== "";
  const active = [from || to, adId, !collectionSelected && payment].filter(
    Boolean,
  ).length;
  const selectedAd = ads.data?.find((ad) => String(ad.id) === adId);
  const queues = [
    { label: desk("all"), value: summary?.totalOrders, status: "" },
    {
      label: desk("pendingTab"),
      value: summary?.pendingOrders,
      status: "pending",
    },
    {
      label: desk("deliveredTab"),
      value: summary?.deliveredOrders,
      status: "delivered",
    },
    {
      label: desk("cancelledTab"),
      value: summary?.cancelledOrders,
      status: "cancelled",
    },
  ] as const;

  const ui = useTranslations("catalogUI");
  const columns =
    "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,1.35fr)_minmax(0,0.85fr)_minmax(4.5rem,0.8fr)_minmax(5.5rem,1fr)_minmax(5.5rem,0.95fr)_3.5rem] lg:max-xl:gap-x-1.5 lg:max-xl:text-xs lg:max-xl:px-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.15fr)_minmax(0,1.25fr)_minmax(0,1fr)_minmax(5.5rem,0.8fr)_minmax(6.5rem,0.9fr)_minmax(6rem,0.86fr)_5rem]";

  return (
    <div className="mx-auto max-w-400 space-y-3 sm:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-3xl">
            {op("queue")}
          </h1>
          {overviewQuery.isError ? (
            <p role="alert" className="text-xs text-destructive">
              {te("fetchReports")}
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              {desk("amountDue")}{" "}
              <bdi dir="ltr" className="font-semibold text-foreground">
                {gross === undefined ? "—" : formatCurrency(gross, locale)}
              </bdi>
            </p>
          )}
        </div>
        <Button size="lg" render={<Link href="/orders/add-order" />}>
          <Plus />
          {t("newOrder")}
        </Button>
      </div>
      <section aria-label={desk("collectionScope")} className="space-y-1.5">
        <h2 className="text-xs font-medium text-muted-foreground">
          {desk("collectionScope")}
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:gap-4">
          {[true, false].map((received) => {
            const selected =
              status === "delivered" && payment === String(received);
            return (
              <CollectionCard
                key={String(received)}
                received={received}
                active={selected}
                summary={
                  query.data?.collections?.[
                    received ? "collected" : "uncollected"
                  ]
                }
                loading={query.isPending}
                onToggle={() => {
                  setStatus("delivered");
                  setPayment(selected ? "" : String(received));
                  setPage(1);
                }}
              />
            );
          })}
        </div>
      </section>
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 pt-3 sm:px-4">
          <div
            className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-1 max-sm:w-full"
            role="group"
            aria-label={ti("status")}
          >
            {queues.map((queue) => (
              <Button
                key={queue.status}
                size="sm"
                variant="ghost"
                aria-pressed={queue.status === status}
                className="h-8 flex-1 gap-1 px-1 text-xs text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-foreground sm:px-3 sm:text-sm"
                onClick={() => {
                  setStatus(queue.status);
                  setPayment("");
                  setPage(1);
                }}
              >
                {queue.label}
                {"value" in queue &&
                  queue.value !== undefined &&
                  !searchText &&
                  !active && (
                    <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
                      {formatNumber(queue.value, locale)}
                    </span>
                  )}
              </Button>
            ))}
          </div>
          <div className="flex min-w-0 flex-1 basis-72 items-center gap-2 sm:max-w-md">
            <ListSearch
              label={desk("search")}
              value={searchText}
              onChange={setSearchText}
            />
            <Button
              variant="outline"
              size="lg"
              aria-expanded={expanded}
              aria-controls="order-filters"
              onClick={() => setExpanded(!expanded)}
            >
              <SlidersHorizontal />
              {desk("filters")}
              {active > 0 && <span>({active})</span>}
            </Button>
          </div>
        </div>
        <div
          id="order-filters"
          hidden={!expanded}
          className="px-3 pt-3 sm:px-4"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <Field className="min-w-0">
              <FieldLabel>{desk("created")}</FieldLabel>
              <DateRangePicker
                value={range.activeWindow}
                onChange={range.selectCustom}
                onClear={() => range.selectPreset("max")}
                emptyLabel={ui("allTime")}
                className="h-9 min-w-0 [&>span]:truncate"
              />
            </Field>
            <FilterSelect
              label={desk("filterPayment")}
              value={payment}
              options={[
                { value: "", label: ti("all") },
                { value: "true", label: desk("paid") },
                { value: "false", label: desk("unpaid") },
              ]}
              onChange={(value) => {
                setPayment(value);
                setPage(1);
              }}
            />
            <AdChoice
              label={ui("ad")}
              value={adId}
              ads={ads.data}
              emptyLabel={ui("allAds")}
              className="min-w-0"
              disabled={ads.isPending}
              onChange={(value) => {
                setAdId(value);
                setPage(1);
              }}
            />
          </div>
          {ads.isError && (
            <ErrorState
              description={te("fetchAdvertising")}
              onRetry={() => void ads.refetch()}
            />
          )}
        </div>
        <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1 text-xs text-muted-foreground sm:px-4">
          <span aria-live="polite" className="font-semibold text-foreground">
            {query.isFetching
              ? ti("loading")
              : query.data &&
                desk("results", {
                  count: query.data.meta.total,
                })}
          </span>
          <span>
            {range.activeWindow ? (
              <>
                {desk("created")} · {formatWindow(range.activeWindow, locale)}
              </>
            ) : (
              desk("now")
            )}
          </span>
          {adId && (
            <bdi className="max-w-48 truncate rounded-md bg-muted px-2 py-1">
              {selectedAd?.adName ||
                selectedAd?.externalAdId ||
                ti("adDetailsTitle", { id: Number(adId) })}
            </bdi>
          )}
          {payment && !collectionSelected && (
            <span className="rounded-md bg-muted px-2 py-1">
              {payment === "true" ? desk("paid") : desk("unpaid")}
            </span>
          )}
          {hasFilters && (
            <Button
              variant="ghost"
              size="xs"
              className="ms-auto"
              onClick={clearFilters}
            >
              <X />
              {t("clearFilters")}
            </Button>
          )}
        </div>
        {query.isError ? (
          <ErrorState
            description={te("orders")}
            onRetry={() => void query.refetch()}
          />
        ) : query.isPending ? (
          <div
            className="m-5 h-72 animate-pulse rounded-lg bg-muted"
            aria-label={ti("loading")}
          />
        ) : !query.data.data.length ? (
          <EmptyState
            icon={ReceiptText}
            title={hasFilters ? t("emptyFiltered") : t("empty")}
            action={
              page > 1 ? (
                <Button onClick={() => setPage(page - 1)}>
                  {op("backPage")}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div
              className={cn(
                "hidden items-center gap-3 border-y bg-muted px-5 py-3 text-xs font-medium text-muted-foreground lg:grid",
                columns,
              )}
            >
              <span>{ui("order")}</span>
              <span>{ui("customer")}</span>
              <span>{ui("deliveryAddress")}</span>
              <span>{ui("ad")}</span>
              <span>{t("total")}</span>
              <span>{ti("profitBeforeAdvertising")}</span>
              <span>{ti("status")}</span>
              <span>{op("actions")}</span>
            </div>
            <ul
              className="divide-y max-lg:border-t"
              aria-busy={query.isFetching}
              inert={query.isPlaceholderData}
            >
              {query.data.data.map((order, index) => {
                const ad =
                  order.ad ?? ads.data?.find((item) => item.id === order.adId);
                const amount = Number(order.totalAmount);
                const profitCents =
                  order.status === "cancelled" || !order.items.length
                    ? null
                    : savedSummary(order).profit;
                const profit =
                  profitCents === null ? undefined : profitCents / 100;
                const additional = order.items.length - 1;
                return (
                  <li
                    key={order.id}
                    className={cn(
                      "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 p-3 text-sm hover:bg-accent sm:px-5 sm:py-4",
                      columns,
                    )}
                  >
                    <Link
                      href={`/orders/${order.id}`}
                      className="group flex min-w-0 items-center gap-3 rounded-md focus-visible:ring-2 lg:max-xl:gap-1.5"
                    >
                      <RowNumber meta={query.data?.meta} index={index} />
                      <span className="relative shrink-0">
                        <ProductThumbnail
                          urls={order.items.flatMap(orderImages)}
                          className="size-11 lg:max-xl:size-9"
                        />
                        {additional > 0 && (
                          <span
                            dir="ltr"
                            aria-label={ui("more", { count: additional })}
                            className="absolute -end-1.5 -bottom-1 rounded-full border-2 border-card bg-foreground px-1 text-[10px] leading-4 font-bold text-background"
                          >
                            +{additional}
                          </span>
                        )}
                      </span>
                      <span className="min-w-0">
                        <bdi
                          title={order.orderId}
                          className="block truncate font-semibold group-hover:underline"
                        >
                          {order.orderNumber ?? `ORD-${order.id}`}
                        </bdi>
                        <span className="text-xs text-muted-foreground">
                          {formatDate(order.createdAt, locale)}
                        </span>
                      </span>
                    </Link>
                    <div className="min-w-0 max-lg:row-start-2">
                      <p
                        className="truncate font-medium"
                        title={order.customerName}
                      >
                        <bdi>{order.customerName}</bdi>
                      </p>
                      <bdi
                        dir="ltr"
                        className="block truncate text-xs tabular-nums text-muted-foreground"
                      >
                        {order.phone}
                      </bdi>
                    </div>
                    <div className="min-w-0 text-sm max-lg:col-span-full max-lg:row-start-4 lg:max-xl:text-xs">
                      <span className="me-2 text-xs text-muted-foreground lg:hidden">
                        {ui("deliveryAddress")}
                      </span>
                      <bdi
                        className="wrap-anywhere lg:line-clamp-3"
                        title={order.address ?? undefined}
                      >
                        {order.address?.trim() || "—"}
                      </bdi>
                    </div>
                    <div
                      className={cn(
                        "min-w-0 text-xs max-lg:col-span-full max-lg:row-start-5 xl:text-sm",
                        !ad && "max-lg:hidden",
                      )}
                    >
                      {ad ? (
                        <Link
                          href={`/advertising/${ad.id}`}
                          className="block w-fit max-w-full truncate rounded-sm underline underline-offset-4 hover:text-primary focus-visible:ring-2"
                          title={ad.adName ?? undefined}
                        >
                          {ad.adName ||
                            ad.externalAdId ||
                            ti("adDetailsTitle", { id: ad.id })}
                        </Link>
                      ) : (
                        <span className="hidden text-muted-foreground lg:inline">
                          —
                        </span>
                      )}
                    </div>

                    <bdi
                      dir="ltr"
                      className="text-base font-bold tabular-nums max-lg:col-start-2 max-lg:row-start-1 max-lg:justify-self-end lg:justify-self-start lg:text-sm"
                    >
                      {formatCurrency(amount, locale)}
                    </bdi>
                    <div className="flex flex-wrap items-baseline gap-x-2 max-lg:col-start-1 max-lg:row-start-3 lg:flex-col">
                      <span className="text-xs text-muted-foreground lg:hidden">
                        {ti("profitBeforeAdvertising")}
                      </span>
                      <bdi dir="ltr" className={profitClass(profit)}>
                        {formatProfit(profit, locale)}
                      </bdi>
                      {order.status === "pending" && profit !== undefined && (
                        <span className="text-xs text-muted-foreground">
                          {desk("estimated")}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 max-lg:col-start-2 max-lg:row-start-2 lg:items-start">
                      <StatusBadge status={order.status} />
                      <CollectionState order={order} />
                    </div>
                    <div className="max-lg:col-start-2 max-lg:row-start-3 max-lg:justify-self-end">
                      <OrderActions
                        order={order}
                        onChanged={(action) => {
                          const leavesQueue =
                            action === "delete" ||
                            (action === "collection"
                              ? Boolean(payment)
                              : Boolean(status));
                          if (
                            leavesQueue &&
                            page > 1 &&
                            query.data.data.length === 1
                          )
                            setPage(page - 1);
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center gap-4 border-t px-5 py-4">
              <FilterSelect
                label={ui("perPage")}
                value={limit}
                inline
                options={PAGE_SIZE_OPTIONS.map((value) => ({
                  value,
                  label: String(value),
                }))}
                onChange={(value) => {
                  setLimit(value);
                  setPage(1);
                }}
              />
              <div className="min-w-52 flex-1 [&>div]:border-0 [&>div]:pt-0">
                <Pagination
                  currentPage={query.data.meta.page}
                  totalPages={Math.max(query.data.meta.totalPages, 1)}
                  hasPreviousPage={page > 1}
                  hasNextPage={page < query.data.meta.totalPages}
                  onPrevious={() =>
                    setPage((current) => Math.max(1, current - 1))
                  }
                  onNext={() => setPage((current) => current + 1)}
                  isFetching={query.isFetching}
                />
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
