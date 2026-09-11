-- V11.56 Advanced Prescription System.
-- Additive only: managed medicine database, reusable prescription templates,
-- repeat-prescription support data, and explicit history-comparison source data.

CREATE TYPE "PrescriptionAdviceTemplateKind" AS ENUM ('GENERAL', 'LIFESTYLE', 'DIET', 'EXERCISE');

CREATE TABLE "MedicineCatalog" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "genericName" TEXT,
  "strength" TEXT,
  "dosageForm" TEXT,
  "route" TEXT,
  "notes" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MedicineCatalog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MedicineCatalog_isActive_name_idx"
ON "MedicineCatalog"("isActive", "name");

CREATE INDEX "MedicineCatalog_genericName_idx"
ON "MedicineCatalog"("genericName");

CREATE TABLE "PrescriptionMedicineTemplate" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "medicineId" TEXT,
  "medicineName" TEXT NOT NULL,
  "genericName" TEXT,
  "strength" TEXT,
  "dose" TEXT NOT NULL,
  "route" TEXT,
  "frequency" TEXT NOT NULL,
  "duration" TEXT NOT NULL,
  "quantity" TEXT,
  "instructions" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PrescriptionMedicineTemplate_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PrescriptionMedicineTemplate_isActive_name_idx"
ON "PrescriptionMedicineTemplate"("isActive", "name");

CREATE INDEX "PrescriptionMedicineTemplate_medicineId_idx"
ON "PrescriptionMedicineTemplate"("medicineId");

ALTER TABLE "PrescriptionMedicineTemplate"
ADD CONSTRAINT "PrescriptionMedicineTemplate_medicineId_fkey"
FOREIGN KEY ("medicineId") REFERENCES "MedicineCatalog"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "PrescriptionAdviceTemplate" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "kind" "PrescriptionAdviceTemplateKind" NOT NULL,
  "content" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PrescriptionAdviceTemplate_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PrescriptionAdviceTemplate_kind_isActive_name_idx"
ON "PrescriptionAdviceTemplate"("kind", "isActive", "name");

CREATE TABLE "PrescriptionInvestigationTemplate" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PrescriptionInvestigationTemplate_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PrescriptionInvestigationTemplate_isActive_name_idx"
ON "PrescriptionInvestigationTemplate"("isActive", "name");
