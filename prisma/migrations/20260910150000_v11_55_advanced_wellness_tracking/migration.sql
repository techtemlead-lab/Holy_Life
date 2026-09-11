-- V11.55 Advanced Wellness Tracking.
-- Additive only: explicit coach/doctor feedback and private before/after transformation images.

CREATE TYPE "WellnessTransformationImageKind" AS ENUM ('BEFORE', 'AFTER');

ALTER TABLE "WellnessCheckIn"
  ADD COLUMN "coachFeedback" TEXT,
  ADD COLUMN "doctorFeedback" TEXT;

CREATE TABLE "WellnessTransformationImage" (
  "id" TEXT NOT NULL,
  "enrollmentId" TEXT NOT NULL,
  "kind" "WellnessTransformationImageKind" NOT NULL,
  "data" BYTEA NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL,
  "sha256" TEXT NOT NULL,
  "uploadedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "WellnessTransformationImage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WellnessTransformationImage_enrollmentId_kind_key"
ON "WellnessTransformationImage"("enrollmentId", "kind");

CREATE INDEX "WellnessTransformationImage_enrollmentId_updatedAt_idx"
ON "WellnessTransformationImage"("enrollmentId", "updatedAt");

CREATE INDEX "WellnessTransformationImage_uploadedById_updatedAt_idx"
ON "WellnessTransformationImage"("uploadedById", "updatedAt");

ALTER TABLE "WellnessTransformationImage"
ADD CONSTRAINT "WellnessTransformationImage_enrollmentId_fkey"
FOREIGN KEY ("enrollmentId") REFERENCES "WellnessEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
