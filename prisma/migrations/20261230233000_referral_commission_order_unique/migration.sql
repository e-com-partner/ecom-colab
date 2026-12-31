-- Pre-check and safe duplicate handling before adding unique constraint on (attributionId, orderId).
-- Preserves all PAID commissions and never deletes financial rows:
-- 1. Aborts immediately if a single (attributionId, orderId) has more than one PAID commission.
-- 2. For any remaining duplicate rows on the same (attributionId, orderId), keeps the highest-priority
--    active row (PAID > APPROVED_FOR_PAYMENT > ELIGIBLE > PENDING_VERIFICATION > REJECTED > REVERSED,
--    then earliest createdAt) and detaches redundant duplicate rows' orderId while recording
--    originalOrderId in calculationDetails and rejectionReason.
DO $$
DECLARE
  conflicting_paid_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO conflicting_paid_count
  FROM (
    SELECT "attributionId", "orderId"
    FROM "ReferralCommission"
    WHERE "orderId" IS NOT NULL AND "status" = 'PAID'
    GROUP BY "attributionId", "orderId"
    HAVING COUNT(*) > 1
  ) AS conflicts;

  IF conflicting_paid_count > 0 THEN
    RAISE EXCEPTION 'Cannot create unique index on (attributionId, orderId): % group(s) have multiple PAID commissions that require manual reconciliation.', conflicting_paid_count;
  END IF;

  WITH ranked AS (
    SELECT
      "id",
      "attributionId",
      "orderId",
      ROW_NUMBER() OVER (
        PARTITION BY "attributionId", "orderId"
        ORDER BY
          CASE "status"
            WHEN 'PAID' THEN 1
            WHEN 'APPROVED_FOR_PAYMENT' THEN 2
            WHEN 'ELIGIBLE' THEN 3
            WHEN 'PENDING_VERIFICATION' THEN 4
            WHEN 'REJECTED' THEN 5
            WHEN 'REVERSED' THEN 6
            ELSE 7
          END ASC,
          "createdAt" ASC,
          "id" ASC
      ) AS rn
    FROM "ReferralCommission"
    WHERE "orderId" IS NOT NULL
  )
  UPDATE "ReferralCommission" AS rc
  SET
    "calculationDetails" = COALESCE(rc."calculationDetails", '{}'::jsonb) || jsonb_build_object(
      'deduplicatedPreUniqueConstraint', true,
      'originalOrderId', ranked."orderId"
    ),
    "rejectionReason" = CASE
      WHEN rc."rejectionReason" IS NULL OR rc."rejectionReason" = '' THEN '[DEDUP_PRE_UNIQUE originalOrderId=' || ranked."orderId" || ']'
      ELSE rc."rejectionReason" || ' [DEDUP_PRE_UNIQUE originalOrderId=' || ranked."orderId" || ']'
    END,
    "orderId" = NULL
  FROM ranked
  WHERE rc."id" = ranked."id" AND ranked.rn > 1;
END $$;

-- AddForeignKey: ReferralCommission.orderId -> Order.id
DO $$ BEGIN
  ALTER TABLE "ReferralCommission"
    ADD CONSTRAINT "ReferralCommission_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "Order"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateIndex: enforce at most one referral commission per (attributionId, orderId)
CREATE UNIQUE INDEX "ReferralCommission_attributionId_orderId_key"
  ON "ReferralCommission"("attributionId", "orderId");
