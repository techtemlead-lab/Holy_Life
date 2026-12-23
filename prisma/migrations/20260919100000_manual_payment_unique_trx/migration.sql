-- Additive migration: enforce global uniqueness on active manual payment transaction references
ALTER TABLE "PaymentTransaction" ADD COLUMN IF NOT EXISTS "normalizedTransactionReference" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "PaymentTransaction_normalizedTransactionReference_key"
  ON "PaymentTransaction"("normalizedTransactionReference");
