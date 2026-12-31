import type { OrderStatus, Role } from "@prisma/client";

/**
 * Order state machine — SINGLE source of truth, enforced server-side.
 * The frontend only mirrors these rules; they are never the only guard.
 *
 * CONFIRMED → VALIDATED → PREPARING → PACKAGED → SHIPPED → IN_DELIVERY
 *   ⇄ DELIVERY_FAILED → DELIVERED | REFUSED | RETURNED
 * ON_HOLD from any operational stage (resume returns to statusBeforeHold)
 * CANCELLED: Partner only from CONFIRMED; Admin until PACKAGED (restock).
 */

export type ReasonRule = "REQUIRED" | "NONE";

export type Transition = {
  to: OrderStatus;
  roles: Role[];
  reason: ReasonRule;
  /** CANCELLED restocks the product (only before shipping). */
  restock?: boolean;
};

const OPERATOR: Role[] = ["SUPER_ADMIN", "ADMIN"];
const PARTNER_CANCEL: Role[] = ["SUPER_ADMIN", "ADMIN", "PARTNER"];
const ALL: Role[] = ["SUPER_ADMIN", "ADMIN", "PARTNER"];

export const TRANSITIONS: Record<OrderStatus, Transition[]> = {
  PENDING_CONFIRMATION: [
    // Only the Confirmation Service workflow moves PENDING_CONFIRMATION -> CONFIRMED,
    // or a Partner/Admin can cancel before confirmation starts/completes (restock).
    { to: "CANCELLED", roles: PARTNER_CANCEL, reason: "REQUIRED", restock: true },
  ],
  CONFIRMED: [
    { to: "VALIDATED", roles: OPERATOR, reason: "NONE" },
    { to: "CANCELLED", roles: PARTNER_CANCEL, reason: "REQUIRED", restock: true },
  ],
  VALIDATED: [
    { to: "PREPARING", roles: OPERATOR, reason: "NONE" },
    { to: "ON_HOLD", roles: OPERATOR, reason: "REQUIRED" },
    { to: "CANCELLED", roles: OPERATOR, reason: "REQUIRED", restock: true },
  ],
  ON_HOLD: [
    // resume → dynamic: back to statusBeforeHold (validated below)
    { to: "CANCELLED", roles: OPERATOR, reason: "REQUIRED", restock: true },
  ],
  PREPARING: [
    { to: "PACKAGED", roles: OPERATOR, reason: "NONE" },
    { to: "ON_HOLD", roles: OPERATOR, reason: "REQUIRED" },
    { to: "CANCELLED", roles: OPERATOR, reason: "REQUIRED", restock: true },
  ],
  PACKAGED: [
    { to: "SHIPPED", roles: OPERATOR, reason: "NONE" },
    { to: "ON_HOLD", roles: OPERATOR, reason: "REQUIRED" },
    { to: "CANCELLED", roles: OPERATOR, reason: "REQUIRED", restock: true },
  ],
  SHIPPED: [{ to: "IN_DELIVERY", roles: OPERATOR, reason: "NONE" }],
  IN_DELIVERY: [
    { to: "DELIVERED", roles: OPERATOR, reason: "NONE" },
    { to: "DELIVERY_FAILED", roles: OPERATOR, reason: "REQUIRED" },
    { to: "REFUSED", roles: OPERATOR, reason: "REQUIRED" },
    { to: "RETURNED", roles: OPERATOR, reason: "REQUIRED" },
    { to: "ON_HOLD", roles: OPERATOR, reason: "REQUIRED" },
  ],
  DELIVERY_FAILED: [
    { to: "IN_DELIVERY", roles: OPERATOR, reason: "NONE" },
    { to: "DELIVERED", roles: OPERATOR, reason: "NONE" },
    { to: "REFUSED", roles: OPERATOR, reason: "REQUIRED" },
    { to: "RETURNED", roles: OPERATOR, reason: "REQUIRED" },
    { to: "ON_HOLD", roles: OPERATOR, reason: "REQUIRED" },
  ],
  // DELIVERED is terminal: delivered orders are no longer returned or refused.
  DELIVERED: [],
  REFUSED: [],
  RETURNED: [],
  CANCELLED: [],
};

export type TransitionCheck =
  | { ok: true; transition: Transition | "RESUME" }
  | { ok: false; error: string };

/**
 * Validates a transition for a role. `statusBeforeHold` is required when
 * the order is ON_HOLD (resume target).
 */
export function checkTransition(
  from: OrderStatus,
  to: OrderStatus,
  role: Role,
  statusBeforeHold: OrderStatus | null,
): TransitionCheck {
  // Resume from ON_HOLD → back to the stage it was held from.
  if (from === "ON_HOLD" && statusBeforeHold && to === statusBeforeHold) {
    if (!["SUPER_ADMIN", "ADMIN"].includes(role)) {
      return { ok: false, error: "Action réservée à l'équipe opérations." };
    }
    return { ok: true, transition: "RESUME" };
  }

  const candidates = TRANSITIONS[from] ?? [];
  const match = candidates.find((t) => t.to === to);
  if (!match) {
    return {
      ok: false,
      error: `Transition interdite : ${from} → ${to}.`,
    };
  }
  if (!match.roles.includes(role)) {
    return {
      ok: false,
      error: `Transition ${from} → ${to} non autorisée pour ce rôle.`,
    };
  }
  return { ok: true, transition: match };
}

/** Transitions legally available for a role from a status (for rendering actions). */
export function availableTransitions(
  from: OrderStatus,
  role: Role,
  statusBeforeHold: OrderStatus | null,
): { to: OrderStatus; reason: ReasonRule; restock?: boolean }[] {
  const list: { to: OrderStatus; reason: ReasonRule; restock?: boolean }[] = (
    TRANSITIONS[from] ?? []
  )
    .filter((t) => t.roles.includes(role))
    .map((t) => ({ to: t.to, reason: t.reason, restock: t.restock }));

  if (from === "ON_HOLD" && statusBeforeHold && ["SUPER_ADMIN", "ADMIN"].includes(role)) {
    list.unshift({ to: statusBeforeHold, reason: "NONE" });
  }
  return list;
}

/**
 * Statuses with no outgoing transition at all.
 * DELIVERED is terminal: REFUSED/RETURNED can only occur prior to delivery.
 */
export const TERMINAL_STATUSES: OrderStatus[] = [
  "DELIVERED",
  "REFUSED",
  "RETURNED",
  "CANCELLED",
];

/** Statuses indicating the parcel has already left the warehouse for delivery. */
export const POST_SHIPMENT_STATUSES: readonly OrderStatus[] = [
  "SHIPPED",
  "IN_DELIVERY",
  "DELIVERY_FAILED",
];

/** True once an order has shipped, including when later placed ON_HOLD. */
export function isPostShipmentOrder(order: {
  status: OrderStatus;
  statusBeforeHold?: OrderStatus | null;
  shipment?: { shippedAt: Date | null } | null;
}): boolean {
  if (order.shipment?.shippedAt) return true;
  if (POST_SHIPMENT_STATUSES.includes(order.status)) return true;
  return (
    order.status === "ON_HOLD" &&
    order.statusBeforeHold != null &&
    POST_SHIPMENT_STATUSES.includes(order.statusBeforeHold)
  );
}

/** Pipeline step labels (partner timeline). */
export const ORDER_STEP_LABELS: Record<string, string> = {
  CONFIRMED: "Confirmée",
  VALIDATED: "Validée",
  PREPARING: "Préparation",
  PACKAGED: "Emballée",
  SHIPPED: "Expédiée",
  IN_DELIVERY: "En livraison",
  DELIVERY_FAILED: "Échec de livraison",
  DELIVERED: "Livrée",
};

/** Order pipeline in canonical order (for timeline display). */
export const PIPELINE: OrderStatus[] = [
  "CONFIRMED",
  "VALIDATED",
  "PREPARING",
  "PACKAGED",
  "SHIPPED",
  "IN_DELIVERY",
  "DELIVERED",
];

export { ALL };
