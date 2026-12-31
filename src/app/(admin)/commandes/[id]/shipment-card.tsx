"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Truck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n";
import { saveShipmentInfo, type LogisticsState } from "@/app/(admin)/logistique/actions";

type ShipmentInfo = {
  carrier: string | null;
  trackingNumber: string | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
} | null;

const initialState: LogisticsState = { ok: false };

export function ShipmentCard({
  orderId,
  shipment,
}: {
  orderId: string;
  shipment: ShipmentInfo;
}) {
  const { locale } = useI18n();
  const [state, formAction, pending] = useActionState(
    saveShipmentInfo,
    initialState,
  );

  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
    if (!state.ok && state.error) toast.error(state.error);
  }, [state]);

  const intlLocale = locale === "ar" ? "ar-TN" : locale === "en" ? "en-US" : "fr-FR";
  const formatShipmentDate = (d: Date | null) =>
    d
      ? new Date(d).toLocaleDateString(intlLocale, {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "—";

  const titleLabel =
    locale === "ar"
      ? "التوصيل / الطرد"
      : locale === "en"
        ? "Delivery / Parcel"
        : "Livraison / colis";
  const shippedLabel =
    locale === "ar"
      ? "تم الشحن:"
      : locale === "en"
        ? "Shipped:"
        : "Expédiée :";
  const deliveredLabel =
    locale === "ar"
      ? "تم التسليم:"
      : locale === "en"
        ? "Delivered:"
        : "Livrée :";
  const carrierLabel =
    locale === "ar"
      ? "شركة التوصيل"
      : locale === "en"
        ? "Carrier"
        : "Transporteur";
  const trackingLabel =
    locale === "ar"
      ? "رقم التتبع"
      : locale === "en"
        ? "Tracking number"
        : "N° de suivi";
  const saveLabel =
    locale === "ar"
      ? "حفظ"
      : locale === "en"
        ? "Save"
        : "Enregistrer";

  return (
    <section id="livraison" className="space-y-3">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Truck className="h-4 w-4 text-primary" /> {titleLabel}
      </h2>
      <div className="rounded-xl border p-4">
        <div className="mb-3 flex flex-wrap gap-6 text-xs text-muted-foreground">
          <span>
            {shippedLabel} {formatShipmentDate(shipment?.shippedAt ?? null)}
          </span>
          <span>
            {deliveredLabel} {formatShipmentDate(shipment?.deliveredAt ?? null)}
          </span>
        </div>
        <form action={formAction} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="orderId" value={orderId} />
          <div className="w-full sm:w-auto sm:min-w-44 space-y-1.5">
            <Label htmlFor="carrier" className="text-xs">
              {carrierLabel}
            </Label>
            <Input
              id="carrier"
              name="carrier"
              defaultValue={shipment?.carrier ?? ""}
              maxLength={80}
              placeholder="Yalidine, Poste Tunisienne…"
            />
          </div>
          <div className="w-full sm:w-auto sm:min-w-48 space-y-1.5">
            <Label htmlFor="trackingNumber" className="text-xs">
              {trackingLabel}
            </Label>
            <Input
              id="trackingNumber"
              name="trackingNumber"
              defaultValue={shipment?.trackingNumber ?? ""}
              maxLength={80}
              placeholder="TRK-000123"
            />
          </div>
          <Button type="submit" variant="outline" size="sm" disabled={pending}>
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {saveLabel}
          </Button>
        </form>
      </div>
    </section>
  );
}
