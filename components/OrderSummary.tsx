import { useLocale, useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import type { savedSummary } from "@/lib/order-draft";

export function LineSubtotal({ cents }: { cents: number | null }) {
  const t = useTranslations("orderSummary");
  const locale = useLocale();
  return (
    <div className="flex items-center gap-2 text-sm sm:col-span-3">
      {t("subtotal")}
      <bdi dir="ltr" className="font-semibold tabular-nums">
        {cents === null ? "—" : formatCurrency(cents / 100, locale)}
      </bdi>
    </div>
  );
}

export function OrderSummary({
  draft,
}: {
  draft: Pick<
    ReturnType<typeof savedSummary>,
    "sales" | "cost" | "charged" | "delivery" | "total" | "profit"
  >;
}) {
  const t = useTranslations("orderSummary");
  const locale = useLocale();
  return (
    <Card className="lg:sticky lg:top-4">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl aria-live="polite" className="space-y-3 text-sm">
          {(
            ["sales", "cost", "charged", "delivery", "total", "profit"] as const
          ).map((key) => {
            const value = draft[key];
            return (
              <div
                key={key}
                className="flex flex-wrap justify-between gap-2 data-[key=total]:border-t data-[key=total]:pt-3 data-[key=total]:text-base data-[key=total]:font-bold"
                data-key={key}
              >
                <dt>{t(key)}</dt>
                <dd
                  className={`tabular-nums ${key === "profit" ? "font-semibold text-tile-profit" : key === "cost" ? "font-semibold text-tile-loss " : key === "delivery" ? "font-semibold text-tile-loss" : ""}`}
                >
                  {value === null ? (
                    t("unknown")
                  ) : (
                    <bdi dir="ltr">
                      {value < 0 ? "−" : ""}
                      {formatCurrency(Math.abs(value) / 100, locale)}
                    </bdi>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </CardContent>
    </Card>
  );
}
