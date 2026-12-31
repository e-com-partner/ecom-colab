import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { requireSession } from "@/lib/rbac";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { CONFIRMATION_TEXT } from "@/modules/orders/schemas";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { CsvImportClient } from "./csv-import-client";

export const metadata: Metadata = { title: "Importer des commandes (CSV)" };

export default async function PartnerOrdersImportPage() {
  await requireSession(["PARTNER"]);
  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  const cDict = dict.orders.csvImport;

  return (
    <div className="space-y-5 pb-24 lg:pb-8">
      <PageHeader
        title={cDict.pageTitle}
        description={cDict.pageSubtitle}
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/mes-commandes">
              <ArrowLeft className="h-4 w-4 me-1.5 shrink-0" aria-hidden="true" />
              {cDict.backToOrders}
            </Link>
          </Button>
        }
      />

      <CsvImportClient canonicalConfirmationText={CONFIRMATION_TEXT} />
    </div>
  );
}
