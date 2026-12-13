import { profitClass } from "@/components/StatCard";
import { toMetric } from "@/lib/metrics";
import { formatProfit } from "@/lib/format";
import type { AppLocale } from "@/lib/format";
import type { JsonValue } from "@/lib/api";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";

type ReportRow = Record<string, JsonValue>;

const arabicLabels: Record<string, string> = {
  orderCount: "عدد الطلبات",
  allocatedDeliveryCost: "تكلفة التوصيل المخصّصة",
  allocatedDeliveryCharged: "رسوم التوصيل المخصّصة",
  allocatedAdvertisingSpend: "الإنفاق الإعلاني المخصّص",
  productProfit: "ربح المنتجات",
  customerTotal: "إجمالي المبلغ على العميل",
  profitBeforeAdvertising: "الربح قبل الإعلانات",
  cost: "التكلفة",
  adId: "معرّف الإعلان",
  advertisingSpend: "الإنفاق الإعلاني",
  cancelledOrders: "الطلبات الملغاة",
  createdAt: "تاريخ الإنشاء",
  date: "التاريخ",
  dateBasis: "أساس التاريخ",
  deliveredOrders: "الطلبات المسلّمة",
  linkedOrders: "الطلبات المرتبطة",
  netProfitAfterAdvertising: "صافي الربح بعد الإعلانات",
  orders: "الطلبات",
  productCost: "تكلفة المنتجات",
  productId: "معرّف المنتج",
  productName: "اسم المنتج",
  productRevenue: "إيرادات المنتجات",
  profit: "الربح",
  quantity: "الكمية",
  revenue: "الإيرادات",
  sales: "المبيعات",
  status: "الحالة",
  totalSpend: "إجمالي الإنفاق",
  units: "الوحدات",
  unitsSold: "الوحدات المباعة",
};

function isRecord(value: JsonValue): value is ReportRow {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getRows(value: JsonValue): ReportRow[] | undefined {
  if (Array.isArray(value)) {
    return value.map((row) => (isRecord(row) ? row : { value: row }));
  }
  if (isRecord(value) && Array.isArray(value.data)) {
    return value.data.map((row) => (isRecord(row) ? row : { value: row }));
  }
  return undefined;
}

function formatValue(
  key: string,
  value: JsonValue,
  locale: AppLocale,
): string {
  if (value === null) {
    return "—";
  }
  if (typeof value === "number") {
    return /revenue|cost|profit|spend|sales|amount|charged|customerTotal/i.test(key)
      ? formatCurrency(value, locale)
      : formatNumber(value, locale);
  }
  if (typeof value === "string") {
    if (!value.trim()) return "—";
    if (key === "dateBasis" && value === "deliveredAt") {
      return locale === "ar" ? "تاريخ التسليم" : "Delivery date";
    }
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
      return /revenue|cost|profit|spend|sales|amount|charged|customerTotal/i.test(key)
        ? formatCurrency(numeric, locale)
        : formatNumber(numeric, locale);
    }
    return /^\d{4}-\d{2}-\d{2}/.test(value)
      ? formatDate(value, locale)
      : value;
  }
  if (typeof value === "boolean") {
    return locale === "ar" ? (value ? "نعم" : "لا") : value ? "Yes" : "No";
  }
  if (Array.isArray(value)) {
    return value.length === 0 ? "—" : `${value.length}`;
  }
  return Object.entries(value)
    .map(([childKey, childValue]) => `${childKey}: ${formatValue(childKey, childValue, locale)}`)
    .join(" · ");
}

export default function ReportDataTable({
  value,
  emptyMessage,
  invalidMessage,
  locale,
}: {
  value: JsonValue | undefined;
  emptyMessage: string;
  invalidMessage: string;
  locale: AppLocale;
}) {
  if (value === undefined) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  const rows = getRows(value);
  if (!rows) {
    return <p role="alert" className="py-6 text-sm text-destructive">{invalidMessage}</p>;
  }
  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  if (columns.length === 0) {
    return <p role="alert" className="py-6 text-sm text-destructive">{invalidMessage}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b text-start text-muted-foreground">
            {columns.map((column) => (
              <th key={column} className="px-3 py-2 text-start font-medium">
                {locale === "ar"
                  ? arabicLabels[column] ??
                    column
                      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
                      .replace(/[_-]+/g, " ")
                  : column
                      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
                      .replace(/[_-]+/g, " ")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b last:border-0">
              {columns.map((column) => (
                <td key={column} className="px-3 py-2.5 align-top">
                  {/profit/i.test(column) && toMetric(row[column]) !== undefined ? <bdi dir="ltr" className={profitClass(toMetric(row[column]))}>{formatProfit(toMetric(row[column]), locale)}</bdi> : column in row ? formatValue(column, row[column], locale) : "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
