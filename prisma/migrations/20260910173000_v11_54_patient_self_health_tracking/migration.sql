-- V11.54: distinguish patient-entered measurements from clinician-entered vitals.
-- Existing rows remain clinical records. The new source field is additive and non-destructive.

CREATE TYPE "PatientVitalSource" AS ENUM ('CLINICAL', 'MEMBER_SELF');

ALTER TABLE "PatientVital"
ADD COLUMN "source" "PatientVitalSource" NOT NULL DEFAULT 'CLINICAL';

CREATE INDEX "PatientVital_patientId_source_recordedAt_idx"
ON "PatientVital"("patientId", "source", "recordedAt");
