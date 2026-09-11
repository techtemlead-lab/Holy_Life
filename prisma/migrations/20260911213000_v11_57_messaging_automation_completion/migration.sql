-- Holy Life V11.57 - advanced messaging automation completion.
-- Additive only: automation classification and business-reference metadata for delivery analytics/recovery.

CREATE TYPE "MessagingAutomationKind" AS ENUM (
  'APPOINTMENT_CONFIRMATION',
  'APPOINTMENT_REMINDER',
  'FOLLOW_UP_REMINDER',
  'PAYMENT_CONFIRMATION',
  'ORDER_STATUS',
  'COURSE_ENROLLMENT_CONFIRMATION',
  'PROGRAM_ENROLLMENT_CONFIRMATION'
);

ALTER TABLE "MessagingDelivery"
  ADD COLUMN "automationKind" "MessagingAutomationKind",
  ADD COLUMN "referenceType" TEXT,
  ADD COLUMN "referenceId" TEXT;

CREATE INDEX "MessagingDelivery_automationKind_createdAt_idx"
  ON "MessagingDelivery"("automationKind", "createdAt");

CREATE INDEX "MessagingDelivery_referenceType_referenceId_idx"
  ON "MessagingDelivery"("referenceType", "referenceId");
