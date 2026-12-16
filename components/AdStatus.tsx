import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { Ad } from "@/lib/api";

export function AdStatus({ ad }: { ad: Pick<Ad, "isActive" | "status"> }) {
  const t = useTranslations("integration");
  const active = ad.isActive ?? (ad.status ? ad.status === "active" : undefined);
  return (
    <Badge variant={active ? "success" : "secondary"}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {t(active === undefined ? "unknownAdStatus" : active ? "activeAds" : "inactiveAds")}
    </Badge>
  );
}
