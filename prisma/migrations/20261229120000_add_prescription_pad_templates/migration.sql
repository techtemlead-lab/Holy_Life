-- Add selectable prescription pad template columns (additive, safe for existing rows)
ALTER TABLE "DoctorProfile"
  ADD COLUMN IF NOT EXISTS "prescriptionTemplate" TEXT NOT NULL DEFAULT 'CLASSIC_GREEN';

ALTER TABLE "Prescription"
  ADD COLUMN IF NOT EXISTS "templateKey" TEXT NOT NULL DEFAULT 'CLASSIC_GREEN';
