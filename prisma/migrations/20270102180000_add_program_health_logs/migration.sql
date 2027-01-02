-- CreateEnum
CREATE TYPE "WellnessGlucoseContext" AS ENUM ('FASTING', 'POST_MEAL', 'RANDOM');

-- CreateTable
CREATE TABLE "WellnessHealthLog" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "liveSessionId" TEXT,
    "recordedById" TEXT,
    "source" "PatientVitalSource" NOT NULL DEFAULT 'MEMBER_SELF',
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "heightCm" DECIMAL(6,2),
    "weightKg" DECIMAL(6,2),
    "bmi" DECIMAL(6,2),
    "waistCm" DECIMAL(6,2),
    "hipCm" DECIMAL(6,2),
    "whRatio" DECIMAL(5,3),
    "bodyFatPercent" DECIMAL(5,2),
    "systolicMmHg" INTEGER,
    "diastolicMmHg" INTEGER,
    "pulseBpm" INTEGER,
    "oxygenSaturation" INTEGER,
    "bloodGlucoseMgDl" DECIMAL(8,2),
    "glucoseContext" "WellnessGlucoseContext",
    "hba1cPercent" DECIMAL(4,2),
    "sleepHours" DECIMAL(4,2),
    "waterLiters" DECIMAL(4,2),
    "patientNote" TEXT,
    "doctorNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WellnessHealthLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WellnessHealthLog_programId_recordedAt_idx" ON "WellnessHealthLog"("programId", "recordedAt");

-- CreateIndex
CREATE INDEX "WellnessHealthLog_enrollmentId_recordedAt_idx" ON "WellnessHealthLog"("enrollmentId", "recordedAt");

-- CreateIndex
CREATE INDEX "WellnessHealthLog_userId_recordedAt_idx" ON "WellnessHealthLog"("userId", "recordedAt");

-- CreateIndex
CREATE INDEX "WellnessHealthLog_liveSessionId_recordedAt_idx" ON "WellnessHealthLog"("liveSessionId", "recordedAt");

-- AddForeignKey
ALTER TABLE "WellnessHealthLog" ADD CONSTRAINT "WellnessHealthLog_programId_fkey" FOREIGN KEY ("programId") REFERENCES "WellnessProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WellnessHealthLog" ADD CONSTRAINT "WellnessHealthLog_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "WellnessEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WellnessHealthLog" ADD CONSTRAINT "WellnessHealthLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WellnessHealthLog" ADD CONSTRAINT "WellnessHealthLog_liveSessionId_fkey" FOREIGN KEY ("liveSessionId") REFERENCES "WellnessLiveSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WellnessHealthLog" ADD CONSTRAINT "WellnessHealthLog_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
