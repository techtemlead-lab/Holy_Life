-- CreateEnum
CREATE TYPE "WellnessLiveSessionStatus" AS ENUM ('SCHEDULED', 'LIVE', 'ENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WellnessLiveSessionProvider" AS ENUM ('BUILTIN_GROUP', 'ZOOM', 'GOOGLE_MEET', 'OTHER');

-- CreateTable
CREATE TABLE "WellnessLiveSession" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleBn" TEXT,
    "description" TEXT,
    "hostUserId" TEXT,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 60,
    "provider" "WellnessLiveSessionProvider" NOT NULL DEFAULT 'BUILTIN_GROUP',
    "roomCode" TEXT NOT NULL,
    "meetingUrl" TEXT,
    "recordingUrl" TEXT,
    "status" "WellnessLiveSessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "maxParticipants" INTEGER NOT NULL DEFAULT 50,
    "isFreePreview" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WellnessLiveSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WellnessLiveSession_roomCode_key" ON "WellnessLiveSession"("roomCode");

-- CreateIndex
CREATE INDEX "WellnessLiveSession_programId_status_scheduledAt_idx" ON "WellnessLiveSession"("programId", "status", "scheduledAt");

-- CreateIndex
CREATE INDEX "WellnessLiveSession_status_scheduledAt_idx" ON "WellnessLiveSession"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "WellnessLiveSession_hostUserId_status_idx" ON "WellnessLiveSession"("hostUserId", "status");

-- AddForeignKey
ALTER TABLE "WellnessLiveSession" ADD CONSTRAINT "WellnessLiveSession_programId_fkey" FOREIGN KEY ("programId") REFERENCES "WellnessProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WellnessLiveSession" ADD CONSTRAINT "WellnessLiveSession_hostUserId_fkey" FOREIGN KEY ("hostUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WellnessLiveSession" ADD CONSTRAINT "WellnessLiveSession_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
