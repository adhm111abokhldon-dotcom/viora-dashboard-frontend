import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import type { OrderStatus } from "@/lib/api";
import { orderStatusBadge } from "@/lib/status";
import { cn } from "@/lib/utils";

export default function StatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  const t = useTranslations("status");

  const label = {
    pending: t("pending"),
    delivered: t("delivered"),
    cancelled: t("cancelled"),
  }[status];

  return (
    <Badge
      variant="outline"
      className={cn("font-medium", orderStatusBadge[status], className)}
    >
      {label}
    </Badge>
  );
}
