"use client";

import { useLocale } from "next-intl";
import type { JsonValue } from "@/lib/api";

function formatLabel(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (character) => character.toUpperCase());
}

const arabicLabels: Record<string, string> = {
  summary: "الملخص",
  financials: "البيانات المالية",
  dateBasis: "أساس التاريخ",
  productCount: "عدد المنتجات",
  totalOrders: "إجمالي الطلبات",
  deliveredOrders: "الطلبات المسلّمة",
  pendingOrders: "الطلبات قيد الانتظار",
  cancelledOrders: "الطلبات الملغاة",
  productRevenue: "إيرادات المنتجات",
  productCost: "تكلفة المنتجات",
  actualDeliveryCost: "تكلفة التوصيل الفعلية",
  deliveryCost: "تكلفة التوصيل",
  deliveryCharged: "رسوم التوصيل المحصّلة",
  profitBeforeAdvertising: "الربح قبل الإعلانات",
  windsorAdvertisingSpend: "إنفاق إعلانات ويندور",
  advertisingSpend: "الإنفاق الإعلاني",
  allocatedAdvertisingSpend: "الإنفاق الإعلاني الموزّع",
  unallocatedAdvertisingSpend: "الإنفاق الإعلاني غير الموزّع",
  netProfitAfterAdvertising: "صافي الربح بعد الإعلانات",
  deliveryRate: "نسبة التسليم",
  totalDeliveryCost: "إجمالي تكلفة التوصيل",
  totalDeliveryCharged: "إجمالي رسوم التوصيل المحصّلة",
  byUnits: "حسب الوحدات",
  byRevenue: "حسب الإيرادات",
  byProfit: "حسب الأرباح",
  advertisingSpendCoverage: "تغطية الإنفاق الإعلاني",
  sales: "المبيعات",
  daily: "يومياً",
  date: "التاريخ",
  items: "العناصر",
  meta: "بيانات الصفحات",
  total: "الإجمالي",
  page: "الصفحة",
  limit: "الحد",
  totalPages: "إجمالي الصفحات",
  adId: "معرّف الإعلان",
  selectedPeriod: "الفترة المحددة",
  dailyPerformance: "الأداء اليومي",
  productPerformance: "أداء المنتجات",
  linkedOrders: "الطلبات المرتبطة",
  isPaymentReceived: "تم استلام الدفعة",
  orderNumber: "رقم الطلب",
  productId: "معرّف المنتج",
  quantity: "الكمية",
  unitSalePrice: "سعر البيع للوحدة",
  unitCost: "تكلفة الوحدة",
  status: "الحالة",
  createdAt: "تاريخ الإنشاء",
};

function ValueView({
  value,
  locale,
}: {
  value: JsonValue;
  locale: string;
}) {
  if (value === null) {
    return <span className="text-muted-foreground">—</span>;
  }
  if (typeof value === "number") {
    return (
      <span className="tabular-nums">
        {new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(
          value,
        )}
      </span>
    );
  }
  if (typeof value === "boolean") {
    return (
      <span>
        {locale.startsWith("ar")
          ? value
            ? "نعم"
            : "لا"
          : value
            ? "Yes"
            : "No"}
      </span>
    );
  }
  if (typeof value === "string") {
    return <span className="break-words">{value}</span>;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="text-muted-foreground">—</span>;
    }
    return (
      <div className="space-y-2">
        {value.map((item, index) => (
          <div key={index} className="rounded-md border p-3">
            <ValueView value={item} locale={locale} />
          </div>
        ))}
      </div>
    );
  }

  const entries = Object.entries(value);
  if (entries.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {entries.map(([key, child]) => (
        <div key={key} className="min-w-0 space-y-1">
          <dt className="text-xs font-medium text-muted-foreground">
            {locale.startsWith("ar")
              ? arabicLabels[key] ?? formatLabel(key)
              : formatLabel(key)}
          </dt>
          <dd className="text-sm">
            <ValueView value={child} locale={locale} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function JsonDataView({
  value,
  emptyLabel,
}: {
  value: JsonValue | undefined;
  emptyLabel: string;
}) {
  const locale = useLocale();

  if (value === undefined) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }

  return <ValueView value={value} locale={locale} />;
}
