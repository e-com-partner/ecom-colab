"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, AlertCircle } from "lucide-react";
import type { OrderStatus, Role } from "@prisma/client";
import { availableTransitions } from "@/modules/orders/transitions";
import { ORDER_STATUS_LABELS } from "@/modules/orders/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { applyOrderStatus, type OrderAdminState } from "../actions";

const initialState: OrderAdminState = { ok: false };

const DANGEROUS: OrderStatus[] = ["REFUSED", "RETURNED", "CANCELLED"];

export function OrderStatusActions({
  orderId,
  status,
  statusBeforeHold,
  role,
}: {
  orderId: string;
  status: OrderStatus;
  statusBeforeHold: OrderStatus | null;
  role: Role;
}) {
  const { dict, locale } = useI18n();
  const [state, formAction, pending] = useActionState(
    applyOrderStatus,
    initialState,
  );
  const [openTo, setOpenTo] = useState<OrderStatus | null>(null);
  const [ackedMessage, setAckedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
    if (!state.ok && state.error) toast.error(state.error);
  }, [state]);

  /**
   * A successful action closes the reason panel. That is *derived* from the
   * action state rather than written back from an effect (React 19 flags
   * setState-in-effect as a cascading render). Clicking a status button
   * acknowledges the last success and opens the requested panel again.
   */
  const successToken = state.ok ? (state.message ?? "ok") : null;
  const panelTarget =
    successToken !== null && ackedMessage !== successToken ? null : openTo;

  const options = availableTransitions(status, role, statusBeforeHold);
  if (options.length === 0) return null;

  const statusLabel = (s: OrderStatus) =>
    dict.statuses?.order?.[s] ?? ORDER_STATUS_LABELS[s] ?? s;
  const resumeLabel =
    locale === "ar"
      ? `استئناف (${statusBeforeHold ? statusLabel(statusBeforeHold) : ""})`
      : locale === "en"
        ? `Resume (${statusBeforeHold ? statusLabel(statusBeforeHold) : ""})`
        : `Reprendre (${statusBeforeHold ? statusLabel(statusBeforeHold) : ""})`;
  const reasonRequiredLabel =
    locale === "ar"
      ? "السبب (إلزامي)"
      : locale === "en"
        ? "Reason (required)"
        : "Motif (obligatoire)";
  const reasonOptionalLabel =
    locale === "ar"
      ? "السبب (اختياري)"
      : locale === "en"
        ? "Reason (optional)"
        : "Motif (optionnel)";
  const reasonPlaceholder =
    locale === "ar"
      ? "مثال: الحريف لا يرد، عنوان غير صحيح…"
      : locale === "en"
        ? "E.g. customer not answering, incorrect address…"
        : "Ex : client ne répond pas, adresse incorrecte…";
  const applyLabel = dict.common.apply;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const needsReason = o.reason === "REQUIRED";
          const dangerous = DANGEROUS.includes(o.to);
          return (
            <Button
              key={o.to}
              size="sm"
              variant={dangerous ? "destructive" : o.to === statusBeforeHold && status === "ON_HOLD" ? "outline" : "default"}
              onClick={() => {
                setAckedMessage(successToken);
                setOpenTo(openTo === o.to ? null : o.to);
              }}
            >
              {o.to === statusBeforeHold && status === "ON_HOLD"
                ? resumeLabel
                : statusLabel(o.to)}
              {needsReason ? "…" : ""}
            </Button>
          );
        })}
      </div>

      {panelTarget && (
        <form
          action={formAction}
          className="flex flex-wrap items-end gap-2 rounded-lg border p-3"
        >
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="to" value={panelTarget} />
          <div className="w-full min-w-0 sm:min-w-64 flex-1 space-y-1.5">
            <label htmlFor="status-reason" className="text-xs font-medium">
              {availableTransitions(status, role, statusBeforeHold).find(
                (t) => t.to === panelTarget,
              )?.reason === "REQUIRED"
                ? reasonRequiredLabel
                : reasonOptionalLabel}
            </label>
            <Input
              id="status-reason"
              name="reason"
              maxLength={1000}
              placeholder={reasonPlaceholder}
            />
          </div>
          <Button
            type="submit"
            size="sm"
            variant={DANGEROUS.includes(panelTarget) ? "destructive" : "default"}
            disabled={pending}
            onClick={(e) => {
              const confirmPrompt =
                locale === "ar"
                  ? `تأكيد : ${statusLabel(panelTarget)} ؟`
                  : locale === "en"
                    ? `Confirm: ${statusLabel(panelTarget)}?`
                    : `Confirmer : ${statusLabel(panelTarget)} ?`;
              if (DANGEROUS.includes(panelTarget) && !window.confirm(confirmPrompt)) {
                e.preventDefault();
              }
            }}
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {applyLabel}
          </Button>
        </form>
      )}

      {!state.ok && state.error ? (
        <div
          role="alert"
          className="flex flex-wrap items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-medium break-words">{state.error}</p>
            {state.error.includes("Livraison / colis") ? (
              <a
                href="#livraison"
                className="inline-block font-semibold underline underline-offset-2 hover:opacity-80"
              >
                {locale === "ar"
                  ? "الانتقال إلى قسم التوصيل / الطرد"
                  : locale === "en"
                    ? "Go to Delivery / Parcel section"
                    : "Saisir dans le bloc Livraison / colis"}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
