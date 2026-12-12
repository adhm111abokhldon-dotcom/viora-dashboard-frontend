import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import type { OrderStatus } from "@/lib/api";
import { orderStatusBadge } from "@/lib/status";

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
      variant={orderStatusBadge[status]}
      className={className}
    >
      {label}
    </Badge>
  );
}
