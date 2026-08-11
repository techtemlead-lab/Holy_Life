-- Holy Life application completion: local wellness programs and support tickets.
CREATE TYPE "WellnessProgramStatus" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED');
CREATE TYPE "WellnessEnrollmentStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');
CREATE TYPE "SupportTicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING_ON_USER', 'RESOLVED', 'CLOSED');
CREATE TYPE "SupportTicketPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

CREATE TABLE "WellnessProgram" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameBn" TEXT,
    "summary" TEXT,
    "summaryBn" TEXT,
    "description" TEXT,
    "descriptionBn" TEXT,
    "coachUserId" TEXT,
    "durationDays" INTEGER NOT NULL DEFAULT 30,
    "allowSelfEnrollment" BOOLEAN NOT NULL DEFAULT false,
    "status" "WellnessProgramStatus" NOT NULL DEFAULT 'DRAFT',
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WellnessProgram_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WellnessEnrollment" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "WellnessEnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "progressPercent" INTEGER NOT NULL DEFAULT 0,
    "goal" TEXT,
    "notes" TEXT,
    "assignedById" TEXT,
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WellnessEnrollment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SupportTicket" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'GENERAL',
    "priority" "SupportTicketPriority" NOT NULL DEFAULT 'NORMAL',
    "status" "SupportTicketStatus" NOT NULL DEFAULT 'OPEN',
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SupportMessage" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "authorUserId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "isStaff" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SupportMessage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WellnessProgram_slug_key" ON "WellnessProgram"("slug");
CREATE INDEX "WellnessProgram_status_displayOrder_idx" ON "WellnessProgram"("status", "displayOrder");
CREATE INDEX "WellnessProgram_coachUserId_status_idx" ON "WellnessProgram"("coachUserId", "status");
CREATE UNIQUE INDEX "WellnessEnrollment_programId_userId_key" ON "WellnessEnrollment"("programId", "userId");
CREATE INDEX "WellnessEnrollment_userId_status_updatedAt_idx" ON "WellnessEnrollment"("userId", "status", "updatedAt");
CREATE INDEX "WellnessEnrollment_programId_status_updatedAt_idx" ON "WellnessEnrollment"("programId", "status", "updatedAt");
CREATE UNIQUE INDEX "SupportTicket_code_key" ON "SupportTicket"("code");
CREATE INDEX "SupportTicket_userId_status_updatedAt_idx" ON "SupportTicket"("userId", "status", "updatedAt");
CREATE INDEX "SupportTicket_status_priority_lastMessageAt_idx" ON "SupportTicket"("status", "priority", "lastMessageAt");
CREATE INDEX "SupportMessage_ticketId_createdAt_idx" ON "SupportMessage"("ticketId", "createdAt");
CREATE INDEX "SupportMessage_authorUserId_createdAt_idx" ON "SupportMessage"("authorUserId", "createdAt");

ALTER TABLE "WellnessProgram" ADD CONSTRAINT "WellnessProgram_coachUserId_fkey" FOREIGN KEY ("coachUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WellnessProgram" ADD CONSTRAINT "WellnessProgram_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WellnessProgram" ADD CONSTRAINT "WellnessProgram_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WellnessEnrollment" ADD CONSTRAINT "WellnessEnrollment_programId_fkey" FOREIGN KEY ("programId") REFERENCES "WellnessProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WellnessEnrollment" ADD CONSTRAINT "WellnessEnrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WellnessEnrollment" ADD CONSTRAINT "WellnessEnrollment_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Existing Support Staff roles gain local support-ticket access through the existing messaging permissions.
INSERT INTO "RolePermission" ("roleId", "permissionId", "allowed", "grantedAt")
SELECT r."id", p."id", true, CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('system.messaging.campaign.view', 'system.messaging.campaign.send')
WHERE r."code" = 'SUPPORT_STAFF'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
