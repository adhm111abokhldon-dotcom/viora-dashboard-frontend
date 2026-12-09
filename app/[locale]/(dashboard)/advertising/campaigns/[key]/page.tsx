"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PageHeader from "@/components/PageHeader";

export default function LegacyCampaignPage() {
  const ti = useTranslations("integration");

  return (
    <div className="space-y-6">
      <PageHeader title={ti("campaignManagementUnavailableTitle")} />
      <Card>
        <CardHeader>
          <CardTitle>{ti("campaignManagementUnavailableTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {ti("campaignManagementUnavailable")}
          </p>
          <Button render={<Link href="/advertising" />}>
            {ti("backToAdvertising")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
