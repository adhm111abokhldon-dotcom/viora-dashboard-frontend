"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { Clock3, DollarSign, ShoppingBag, TrendingUp } from "lucide-react";

import ErrorState from "@/components/ErrorState";
import OrderActions from "@/components/OrderActions";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { containerVariants, itemVariants } from "@/lib/motion";
import { useAppToast } from "@/lib/toast";
import { cancelOrder, deliverOrder, getOrders, getSalesByDayReport, getSummaryReport } from "@/lib/api";

type Tone = "positive" | "negative" | "neutral";

interface DashboardStatProps {
  title: string;
  value: string;
  change: string | null;
  description: string;
  tone: Tone;
  icon: React.ComponentType<{ className?: string }>;
}

function metricNumber(value: unknown): number | undefined {
  if (value === undefined || value === "") {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function comparePercent(current: number | undefined, previous: number | undefined) {
  if (current === undefined || previous === undefined || previous === 0) {
    return null;
  }
  const difference = ((current - previous) / Math.abs(previous)) * 100;
  return {
    label: "" + (difference >= 0 ? "+" : "") + "" + difference.toFixed(1) + "%",
    tone: (difference >= 0 ? "positive" : "negative") as Tone,
  };
}

const toneStyles: Record<Tone, { border: string; icon: string; text: string }> = {
  positive: {
    border: "border-s-success",
    icon: "bg-success text-success-foreground",
    text: "text-success",
  },
  negative: {
    border: "border-s-destructive",
    icon: "bg-destructive text-destructive-foreground",
    text: "text-destructive",
  },
  neutral: {
    border: "border-s-border",
    icon: "bg-primary text-primary-foreground",
    text: "text-muted-foreground",
  },
};

function DashboardStat({ title, value, change, description, tone, icon: IconComponent }: DashboardStatProps) {
  const styles = toneStyles[tone];
  const Icon = IconComponent;
  return (
    <Card className={`overflow-hidden border-s-4 shadow-none ${styles.border}`}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">{value}</p>
          </div>
          <div className={`flex size-10 shrink-0 items-center justify-center rounded-md ${styles.icon}`}>
            <Icon className="size-5" />
          </div>
        </div>
        <div className="mt-4 flex min-h-5 items-center gap-2 text-xs">
          {change !== null && (
            <span className={`font-semibold tabular-nums ${styles.text}`}>
              {change}
            </span>
          )}
          <span className="text-muted-foreground">{description}</span>
        </div>
      </CardContent>
    </Card>
  );
}

const chartConfig = {
  sales: {
    label: "Sales",
    color: "var(--primary)",
  },
};

const statusColor = {
  pending: "bg-warning",
  delivered: "bg-success",
  cancelled: "bg-destructive",
};

export default function DashboardPage() {
  const t = useTranslations("dashboard");
  const tStatus = useTranslations("status");
  const te = useTranslations("errors");
  const locale = useLocale() as "en" | "ar";
  const queryClient = useQueryClient();
  const toast = useAppToast();

  const todayQuery = useQuery({
    queryKey: ["reports", "dashboard-summary", "today"],
    queryFn: () => getSummaryReport({ range: "today" }),
  });
  const yesterdayQuery = useQuery({
    queryKey: ["reports", "dashboard-summary", "yesterday"],
    queryFn: () => getSummaryReport({ range: "yesterday" }),
  });
  const salesQuery = useQuery({
    queryKey: ["reports", "dashboard-sales", "last-7-days"],
    queryFn: () => getSalesByDayReport({ range: "last-7-days" }),
  });
  const ordersQuery = useQuery({
    queryKey: ["orders", { page: 1, limit: 5 }],
    queryFn: () => getOrders({ page: 1, limit: 5 }),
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
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["advertisingPerformance"] }),
      ]);
    },
    onError: (error) => toast.error(error, "updateOrderStatus"),
  });

  const summary = todayQuery.data?.summary;
  const previous = yesterdayQuery.data?.summary;
  const productRevenue = metricNumber(summary?.productRevenue);
  const previousRevenue = metricNumber(previous?.productRevenue);
  const netProfit = metricNumber(summary?.netProfitAfterAdvertising);
  const previousNetProfit = metricNumber(previous?.netProfitAfterAdvertising);
  const revenueChange = comparePercent(productRevenue, previousRevenue);
  const profitChange = comparePercent(netProfit, previousNetProfit);

  if (todayQuery.isPending) {
    return (
      <div className="space-y-7">
        <div className="space-y-3">
          <div className="h-8 w-36 animate-pulse rounded-md bg-muted" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-muted" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-36 animate-pulse rounded-lg border bg-card" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-lg border bg-card" />
      </div>
    );
  }

  if (todayQuery.isError || !todayQuery.data) {
    return (
      <div className="space-y-7">
        <PageHeader title={t("title")} description={t("description")} />
        <ErrorState
          description={te("fetchDashboard")}
          onRetry={() => void todayQuery.refetch()}
        />
      </div>
    );
  }

  const stats = [
    {
      title: t("todaySales"),
      value: productRevenue === undefined ? "—" : formatCurrency(productRevenue, locale),
      change: revenueChange?.label ?? null,
      tone: revenueChange?.tone ?? "neutral",
      description: revenueChange ? t("vsYesterday") : t("noSalesYesterday"),
      icon: DollarSign,
    },
    {
      title: t("todayProfit"),
      value: netProfit === undefined ? "—" : formatCurrency(netProfit, locale),
      change: profitChange?.label ?? null,
      tone: profitChange?.tone ?? "neutral",
      description: profitChange ? t("vsYesterday") : t("noProfitYesterday"),
      icon: TrendingUp,
    },
    {
      title: t("ordersToday"),
      value: formatNumber(todayQuery.data.summary.totalOrders, locale),
      change: null,
      tone: "neutral" as const,
      description: t("vsYesterday"),
      icon: ShoppingBag,
    },
    {
      title: t("pendingOrders"),
      value: formatNumber(todayQuery.data.pending, locale),
      change: null,
      tone: "neutral" as const,
      description: t("awaitingDelivery"),
      icon: Clock3,
    },
  ];

  type OrderStatusKey = "pending" | "delivered" | "cancelled";

  const orderStatuses: { key: OrderStatusKey; count: number }[] = [
    { key: "pending", count: todayQuery.data.pending },
    { key: "delivered", count: todayQuery.data.delivered },
    { key: "cancelled", count: todayQuery.data.cancelled },
  ];
  const totalStatuses = orderStatuses.reduce((total, item) => total + item.count, 0);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="mx-auto w-full max-w-400 space-y-7"
    >
      <motion.div variants={itemVariants}>
        <PageHeader title={t("title")} description={t("description")} />
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <motion.div key={stat.title} variants={itemVariants}>
            <DashboardStat {...stat} />
          </motion.div>
        ))}
      </div>

      <motion.div variants={itemVariants}>
        <Card className="shadow-none">
          <CardHeader className="border-b">
            <CardTitle className="text-base font-semibold">{t("salesOverview")}</CardTitle>
            <CardDescription>{t("salesOverviewDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="px-3 py-5 sm:px-6">
            {salesQuery.isPending ? (
              <div className="h-72 animate-pulse rounded-md bg-muted" />
            ) : salesQuery.isError ? (
              <p role="alert" className="text-sm text-destructive">{te("fetchDashboard")}</p>
            ) : (
              <ChartContainer config={chartConfig} className="h-72 w-full">
                <AreaChart data={salesQuery.data}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value: string) => formatDate(value, locale)}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value: number) => "$" + formatNumber(value, locale, { maximumFractionDigits: 0 })}
                  />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="var(--primary)"
                    fill="var(--primary)"
                    fillOpacity={0.12}
                    strokeWidth={3}
                    connectNulls={false}
                  />
                </AreaChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <motion.div variants={itemVariants}>
          <Card className="h-full shadow-none">
            <CardHeader className="border-b">
              <CardTitle className="text-base font-semibold">{t("orderStatus")}</CardTitle>
              <CardDescription>{t("orderStatusDescription")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 p-5">
              {orderStatuses.map(({ key, count }) => {
                const percentage = totalStatuses > 0 ? (count / totalStatuses) * 100 : 0;
                return (
                  <div key={key} className="space-y-2">
                    <div className="flex items-center justify-between gap-4 text-sm">
                      <span className="flex items-center gap-2">
                        <span className={`size-2.5 rounded-sm ${statusColor[key]} `}/>
                        {tStatus(key)}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatNumber(count, locale)} {" "}
                        <span className="font-normal text-muted-foreground">
                          ({formatNumber(percentage, locale, { maximumFractionDigits: 0 })}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-sm bg-muted">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${percentage}%` }}
                        transition={{ duration: 0.45, ease: "easeOut" }}
                        className={`h-full ${statusColor[key]}`}
                      />
                    </div>
                  </div>
                );
              })}
              <div className="flex items-center justify-between border-t pt-4 text-sm">
                <span className="text-muted-foreground">{t("totalOrders")}</span>
                <span className="font-bold tabular-nums">
                  {formatNumber(totalStatuses, locale)}
                </span>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card className="h-full shadow-none">
            <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base font-semibold">{t("recentOrders")}</CardTitle>
                <CardDescription className="mt-1">{t("recentOrdersDescription")}</CardDescription>
              </div>
              <Button variant="outline" size="sm" render={<Link href="/orders" />}>{"viewAll"}</Button>
            </CardHeader>
            <CardContent className="p-0">
              {ordersQuery.isPending ? (
                <div className="space-y-3 p-5">
                  {Array.from({ length: 4 }, (_, index) => (
                    <div key={index} className="h-10 animate-pulse rounded-md bg-muted" />
                  ))}
                </div>
              ) : ordersQuery.isError ? (
                <div className="p-5">
                  <ErrorState
                    description={te("fetchOrders")}
                    onRetry={() => void ordersQuery.refetch()}
                  />
                </div>
              ) : ordersQuery.data.data.length === 0 ? (
                <div className="flex min-h-48 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
                  <ShoppingBag className="size-8 text-muted-foreground" />
                  <p className="text-sm font-medium">{t("empty")}</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>{t("tableOrder")}</TableHead>
                      <TableHead>{t("tableCustomer")}</TableHead>
                      <TableHead>{t("tableItems")}</TableHead>
                      <TableHead>{t("tableStatus")}</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ordersQuery.data.data.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-semibold tabular-nums">
                          <Link href={"/orders/" + String(order.id)} className="hover:underline">
                            #{order.orderNumber ?? "ORD-" + order.id}
                          </Link>
                          <div className="text-xs font-normal text-muted-foreground">
                            {formatDate(order.createdAt, locale)}
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{order.customerName}</TableCell>
                        <TableCell>
                          {formatNumber(order.items.reduce((sum, item) => sum + item.quantity, 0), locale)}
                        </TableCell>
                        <TableCell><StatusBadge status={order.status} /></TableCell>
                        <TableCell>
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
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}
