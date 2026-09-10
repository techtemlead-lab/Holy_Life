-- V11.53 Phase 1 clinical data completion.
-- Additive only: structured condition statuses, stored BMI snapshot, and structured prescription advice.

CREATE TYPE "ClinicalConditionStatus" AS ENUM ('UNKNOWN', 'NO', 'YES', 'CONTROLLED');

ALTER TABLE "PatientClinicalProfile"
  ADD COLUMN "diabetesStatus" "ClinicalConditionStatus" NOT NULL DEFAULT 'UNKNOWN',
  ADD COLUMN "hypertensionStatus" "ClinicalConditionStatus" NOT NULL DEFAULT 'UNKNOWN';

ALTER TABLE "PatientVital"
  ADD COLUMN "bmi" DECIMAL(7,2);

UPDATE "PatientVital"
SET "bmi" = ROUND(("weightKg" / POWER(("heightCm" / 100.0), 2))::numeric, 2)
WHERE "heightCm" IS NOT NULL
  AND "weightKg" IS NOT NULL
  AND "heightCm" > 0;

ALTER TABLE "Prescription"
  ADD COLUMN "lifestyleAdvice" TEXT,
  ADD COLUMN "dietAdvice" TEXT,
  ADD COLUMN "exerciseAdvice" TEXT,
  ADD COLUMN "investigationAdvice" TEXT;
