import type { OrderStatus } from "@prisma/client";
import type { Locale } from "@/lib/i18n/types";

/** French labels + badge variants shared by admin and partner UIs. */

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: "En attente de confirmation",
  CONFIRMED: "Confirmée",
  VALIDATED: "Validée",
  ON_HOLD: "En attente",
  PREPARING: "Préparation",
  PACKAGED: "Emballée",
  SHIPPED: "Expédiée",
  IN_DELIVERY: "En livraison",
  DELIVERY_FAILED: "Échec de livraison",
  DELIVERED: "Livrée",
  REFUSED: "Refusée",
  RETURNED: "Retournée",
  CANCELLED: "Annulée",
};

export type BadgeTone = "success" | "secondary" | "warning" | "destructive" | "info";

/**
 * Semantic colour per status. Each operational stage gets its OWN colour so an
 * operator can read the pipeline at a glance instead of seeing seven blues.
 * (CONFIRMED blue / VALIDATED indigo / PREPARING purple / PACKAGED cyan /
 *  SHIPPED brand / IN_DELIVERY orange / DELIVERED green / ON_HOLD amber /
 *  REFUSED + RETURNED red / CANCELLED grey.)
 */
export const ORDER_STATUS_TONES: Record<OrderStatus, BadgeTone> = {
  PENDING_CONFIRMATION: "warning",
  CONFIRMED: "info",
  VALIDATED: "info",
  ON_HOLD: "warning",
  PREPARING: "info",
  PACKAGED: "info",
  SHIPPED: "info",
  IN_DELIVERY: "warning",
  DELIVERY_FAILED: "warning",
  DELIVERED: "success",
  REFUSED: "destructive",
  RETURNED: "destructive",
  CANCELLED: "secondary",
};

/**
 * Per-status class overrides so each stage is visually distinct rather than
 * collapsing onto the generic `info` badge. Kept next to the tone map so the
 * two never drift apart.
 */
export const ORDER_STATUS_CLASSES: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: "border-transparent bg-amber-100 text-amber-800",
  CONFIRMED: "border-transparent bg-info-100 text-info-700",
  VALIDATED: "border-transparent bg-brand-100 text-brand-800",
  ON_HOLD: "border-transparent bg-warning-100 text-warning-700",
  PREPARING: "border-transparent bg-violet-100 text-violet-700",
  PACKAGED: "border-transparent bg-cyan-100 text-cyan-700",
  SHIPPED: "border-transparent bg-brand-100 text-brand-700",
  IN_DELIVERY: "border-transparent bg-orange-100 text-orange-700",
  DELIVERY_FAILED: "border-transparent bg-amber-100 text-amber-900",
  DELIVERED: "border-transparent bg-success-100 text-success-700",
  REFUSED: "border-transparent bg-danger-100 text-danger-700",
  RETURNED: "border-transparent bg-danger-100 text-danger-700",
  CANCELLED: "border-transparent bg-ink-100 text-ink-600",
};

export const ORDER_FILTER_STATUSES: OrderStatus[] = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "VALIDATED",
  "ON_HOLD",
  "PREPARING",
  "PACKAGED",
  "SHIPPED",
  "IN_DELIVERY",
  "DELIVERY_FAILED",
  "DELIVERED",
  "REFUSED",
  "RETURNED",
  "CANCELLED",
];

/**
 * Plain-language body for the partner notification raised on a status change.
 * Pure so the wording rules stay unit-testable and free of service coupling.
 */
export function buildStatusBody(
  to: OrderStatus,
  from: OrderStatus,
  reason?: string,
  options?: { restocked?: boolean },
): string {
  const move = `Statut : ${ORDER_STATUS_LABELS[from] ?? from} → ${ORDER_STATUS_LABELS[to] ?? to}.`;

  switch (to) {
    case "DELIVERED":
      return `${move} Votre gain est calculé et sera disponible après la période de règlement.`;
    case "DELIVERY_FAILED":
      return `${move} Tentative de livraison échouée (aucuns frais appliqués ; nouvelle tentative possible).${reason ? ` Motif : ${reason}.` : ""}`;
    case "REFUSED":
    case "RETURNED":
      return `${move} Le traitement financier du retour a été appliqué.${reason ? ` Motif : ${reason}.` : ""}`;
    case "ON_HOLD":
      return `${move} La commande est suspendue par l'opérateur.${reason ? ` Motif : ${reason}.` : ""}`;
    case "CANCELLED":
      return options?.restocked === false
        ? `${move} Annulée après expédition (aucune remise en stock automatique).${reason ? ` Motif : ${reason}.` : ""}`
        : `${move} Le stock a été réintégré.${reason ? ` Motif : ${reason}.` : ""}`;
    case "SHIPPED":
      return `${move} Le colis a été pris en charge par le transporteur.`;
    default:
      return move;
  }
}

/**
 * Body for the EARNING notification raised when a return-cost rule reverses
 * (and possibly charges) a partner earning. Amounts arrive already formatted
 * to 3 decimals by the caller.
 */
export function buildEarningReversalBody(
  originalEarning: string,
  reversedEarning: string,
  totalCharged: string,
  rule: string,
): string {
  const reversal = `Votre gain de ${originalEarning} DT a été annulé (${reversedEarning} DT repris).`;
  const charge = Number(totalCharged) > 0
    ? ` Frais de retour appliqués : ${totalCharged} DT.`
    : "";
  return `${reversal}${charge} Règle appliquée : ${rule}.`;
}

/**
 * Body for the EARNING notification raised when return fees are debited from a
 * partner's balance without an earning reversal (e.g. SHARED_4_DT or delivery fee).
 */
export function buildReturnCostDebitBody(
  chargedAmount: string,
  rule: string,
): string {
  return rule === "SHARED_4_DT"
    ? `Frais de retour débités : ${chargedAmount} DT (votre part sur 4.000 DT).`
    : `Frais de retour débités : ${chargedAmount} DT (${rule}).`;
}

/**
 * Localized FR / AR / EN title + body (and push copy) for partner DELIVERY_FAILED notifications,
 * stating clearly that no return fees were applied and preserving the exact failure reason.
 */
export function buildDeliveryFailedNotification(opts: {
  locale: Locale;
  orderNumber: string | number;
  reason?: string;
}): { title: string; body: string; pushTitle: string; pushBody: string } {
  const num = String(opts.orderNumber);
  const cleanReason = opts.reason?.trim();

  switch (opts.locale) {
    case "ar":
      return {
        title: `طلب #${num} — فشل التوصيل`,
        body: `فشلت محاولة التوصيل (لم يتم احتساب أي رسوم إرجاع؛ يمكن إعادة المحاولة).${cleanReason ? ` السبب : ${cleanReason}.` : ""}`,
        pushTitle: `⚠️ طلب #${num} — فشل التوصيل`,
        pushBody: `طلبك #${num}: فشل التوصيل (بدون أي رسوم إرجاع).${cleanReason ? ` السبب : ${cleanReason}.` : ""}`,
      };
    case "en":
      return {
        title: `Order #${num} — Delivery Failed`,
        body: `Delivery attempt failed (no return fees applied; delivery can be retried).${cleanReason ? ` Reason: ${cleanReason}.` : ""}`,
        pushTitle: `⚠️ Order #${num} — Delivery Failed`,
        pushBody: `Your order #${num}: Delivery Failed (no return fees applied).${cleanReason ? ` Reason: ${cleanReason}.` : ""}`,
      };
    case "fr":
    default:
      return {
        title: `Commande #${num} — Échec de livraison`,
        body: `Tentative de livraison échouée (aucuns frais appliqués ; nouvelle tentative possible).${cleanReason ? ` Motif : ${cleanReason}.` : ""}`,
        pushTitle: `⚠️ Commande #${num} — Échec de livraison`,
        pushBody: `Votre commande #${num} : Échec de livraison (aucuns frais appliqués).${cleanReason ? ` Motif : ${cleanReason}.` : ""}`,
      };
  }
}

/**
 * Adapts a stored DELIVERY_FAILED notification (written in any of FR/AR/EN) to the
 * viewer's active UI locale while preserving the order number and original failure reason.
 */
export function localizeDeliveryFailedNotification(
  n: { title: string; body: string },
  locale: Locale,
): { title: string; body: string } {
  const titleMatch = n.title.match(
    /^(?:⚠️\s*)?(?:Commande|Order|طلب)\s+#([^\s—]+)\s+—\s+(?:Échec de livraison|Delivery Failed|فشل التوصيل)$/,
  );
  if (!titleMatch) return n;

  const orderNumber = titleMatch[1];
  const reasonMatch = n.body.match(/(?:Motif\s*:|Reason:|السبب\s*:)\s*(.+?)\.?\s*$/);
  const reason = reasonMatch?.[1]?.trim();
  const localized = buildDeliveryFailedNotification({ locale, orderNumber, reason });
  const hasPushPrefix = n.title.startsWith("⚠️");

  return {
    title: hasPushPrefix ? localized.pushTitle : localized.title,
    body: hasPushPrefix ? localized.pushBody : localized.body,
  };
}

/** Tunisian governorates (for order/customer forms). */
export const GOVERNORATES = [
  "Ariana",
  "Béja",
  "Ben Arous",
  "Bizerte",
  "Gabès",
  "Gafsa",
  "Jendouba",
  "Kairouan",
  "Kasserine",
  "Kébili",
  "Kef",
  "Mahdia",
  "Manouba",
  "Médenine",
  "Monastir",
  "Nabeul",
  "Sfax",
  "Sidi Bouzid",
  "Siliana",
  "Sousse",
  "Tataouine",
  "Tozeur",
  "Tunis",
  "Zaghouan",
] as const;
