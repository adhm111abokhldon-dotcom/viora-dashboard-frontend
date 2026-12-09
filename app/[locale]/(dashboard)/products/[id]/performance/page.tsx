"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PageHeader from "@/components/PageHeader";

export default function ProductPerformancePage() {
  const { id } = useParams<{ id: string }>();
  const ti = useTranslations("integration");

  return (
    <div className="space-y-6">
      <PageHeader title={ti("productPerformanceUnavailableTitle")} />
      <Card>
        <CardHeader>
          <CardTitle>{ti("productPerformanceUnavailableTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {ti("productPerformanceUnavailable")}
          </p>
          <div className="flex gap-3">
            <Button variant="outline" render={<Link href={`/products/${id}`} />}>
              {ti("productDetails")}
            </Button>
            <Button render={<Link href="/reports" />}>{ti("viewReports")}</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
