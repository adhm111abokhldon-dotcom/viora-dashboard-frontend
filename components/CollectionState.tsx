import { CircleCheck, CircleDashed } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Order } from "@/lib/api";
import { cn } from "@/lib/utils";

export function CollectionState({ order }: { order: Order }) {
  const t = useTranslations("salesDesk");
  const paid = order.isPaymentReceived;
  const Icon = paid ? CircleCheck : CircleDashed;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium",
        paid ? "text-success" : "text-muted-foreground",
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {paid == null
        ? t("unknown")
        : paid
          ? t("paid")
          : order.status === "cancelled"
            ? t("notDue")
            : t("unpaid")}
    </span>
  );
}
