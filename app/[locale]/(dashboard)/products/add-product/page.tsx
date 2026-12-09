"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PageHeader from "@/components/PageHeader";

export default function AddProductPage() {
  const ti = useTranslations("integration");

  return (
    <div className="space-y-6">
      <PageHeader title={ti("productCreationUnavailableTitle")} />
      <Card>
        <CardHeader>
          <CardTitle>{ti("productCreationUnavailableTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {ti("productCreationUnavailable")}
          </p>
          <Button variant="outline" render={<Link href="/products" />}>
            {ti("backToProducts")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
