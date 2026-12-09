"use client";

import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PageHeader from "@/components/PageHeader";

export default function OrderDeleteUnavailablePage() {
  const t = useTranslations("orders");
  const td = useTranslations("orders.delete");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title={t("deleteUnavailableTitle")} />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-warning" />
            {t("deleteUnavailableTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("deleteUnavailableDescription")}
          </p>
          <Button render={<Link href="/orders" />}>
            {td("backToOrders")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
