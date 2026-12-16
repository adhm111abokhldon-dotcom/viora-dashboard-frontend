import { useTranslations } from "next-intl";
import type { PaginationMeta } from "@/lib/api";
import { cn } from "@/lib/utils";

export function RowNumber({
  meta,
  index,
  className,
}: {
  meta: PaginationMeta | undefined;
  index: number;
  className?: string;
}) {
  const t = useTranslations("common");
  if (!meta) return null;
  const position = meta.total - (meta.page - 1) * meta.limit - index;
  return (
    <span
      className={cn(
        "inline-block min-w-[3ch] shrink-0 text-xs font-medium tabular-nums text-muted-foreground",
        className,
      )}
    >
      <span className="sr-only">{t("rowNumber", { number: position })}</span>
      <bdi dir="ltr" aria-hidden>
        #{position}
      </bdi>
    </span>
  );
}
