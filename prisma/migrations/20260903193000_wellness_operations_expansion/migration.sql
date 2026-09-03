-- Holy Life V11.36: additive Wellness operations expansion.
ALTER TABLE "WellnessProgram"
  ADD COLUMN "startDate" DATE,
  ADD COLUMN "endDate" DATE,
  ADD COLUMN "checkInCadenceDays" INTEGER NOT NULL DEFAULT 7;

ALTER TABLE "WellnessEnrollment"
  ADD COLUMN "currentMilestoneId" TEXT,
  ADD COLUMN "targetDate" DATE,
  ADD COLUMN "nextCheckInAt" DATE,
  ADD COLUMN "lastCheckInAt" TIMESTAMP(3),
  ADD COLUMN "pausedAt" TIMESTAMP(3);

CREATE TABLE "WellnessMilestone" (
  "id" TEXT NOT NULL,
  "programId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "titleBn" TEXT,
  "description" TEXT,
  "targetDay" INTEGER,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WellnessMilestone_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WellnessMilestone_targetDay_check" CHECK ("targetDay" IS NULL OR "targetDay" >= 0)
);

CREATE TABLE "WellnessCheckIn" (
  "id" TEXT NOT NULL,
  "enrollmentId" TEXT NOT NULL,
  "recordedById" TEXT,
  "progressPercent" INTEGER NOT NULL,
  "adherencePercent" INTEGER,
  "energyScore" INTEGER,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WellnessCheckIn_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WellnessCheckIn_progressPercent_check" CHECK ("progressPercent" BETWEEN 0 AND 100),
  CONSTRAINT "WellnessCheckIn_adherencePercent_check" CHECK ("adherencePercent" IS NULL OR "adherencePercent" BETWEEN 0 AND 100),
  CONSTRAINT "WellnessCheckIn_energyScore_check" CHECK ("energyScore" IS NULL OR "energyScore" BETWEEN 1 AND 5)
);

ALTER TABLE "WellnessProgram"
  ADD CONSTRAINT "WellnessProgram_checkInCadenceDays_check" CHECK ("checkInCadenceDays" BETWEEN 1 AND 365),
  ADD CONSTRAINT "WellnessProgram_date_order_check" CHECK ("endDate" IS NULL OR "startDate" IS NULL OR "endDate" >= "startDate");

CREATE INDEX "WellnessProgram_startDate_endDate_idx" ON "WellnessProgram"("startDate", "endDate");
CREATE INDEX "WellnessEnrollment_programId_nextCheckInAt_idx" ON "WellnessEnrollment"("programId", "nextCheckInAt");
CREATE INDEX "WellnessEnrollment_currentMilestoneId_idx" ON "WellnessEnrollment"("currentMilestoneId");
CREATE INDEX "WellnessMilestone_programId_isActive_displayOrder_idx" ON "WellnessMilestone"("programId", "isActive", "displayOrder");
CREATE INDEX "WellnessCheckIn_enrollmentId_createdAt_idx" ON "WellnessCheckIn"("enrollmentId", "createdAt");
CREATE INDEX "WellnessCheckIn_recordedById_createdAt_idx" ON "WellnessCheckIn"("recordedById", "createdAt");

ALTER TABLE "WellnessMilestone"
  ADD CONSTRAINT "WellnessMilestone_programId_fkey" FOREIGN KEY ("programId") REFERENCES "WellnessProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "WellnessMilestone_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "WellnessEnrollment"
  ADD CONSTRAINT "WellnessEnrollment_currentMilestoneId_fkey" FOREIGN KEY ("currentMilestoneId") REFERENCES "WellnessMilestone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "WellnessCheckIn"
  ADD CONSTRAINT "WellnessCheckIn_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "WellnessEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "WellnessCheckIn_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
