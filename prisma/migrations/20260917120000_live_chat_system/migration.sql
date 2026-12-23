-- CreateEnum
CREATE TYPE "LiveChatStatus" AS ENUM ('OPEN', 'ASSIGNED', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "LiveChatSenderType" AS ENUM ('CUSTOMER', 'GUEST', 'STAFF', 'SYSTEM');

-- CreateTable
CREATE TABLE "LiveChatThread" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "userId" TEXT,
    "guestTokenHash" TEXT,
    "visitorName" TEXT NOT NULL,
    "visitorPhone" TEXT,
    "visitorEmail" TEXT,
    "department" TEXT NOT NULL DEFAULT 'GENERAL',
    "subject" TEXT,
    "status" "LiveChatStatus" NOT NULL DEFAULT 'OPEN',
    "assignedStaffId" TEXT,
    "customerUnreadCount" INTEGER NOT NULL DEFAULT 0,
    "staffUnreadCount" INTEGER NOT NULL DEFAULT 0,
    "lastMessagePreview" TEXT,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveChatThread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveChatMessage" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "senderType" "LiveChatSenderType" NOT NULL,
    "senderUserId" TEXT,
    "senderName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "attachmentUrl" TEXT,
    "readByCustomerAt" TIMESTAMP(3),
    "readByStaffAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiveChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LiveChatThread_code_key" ON "LiveChatThread"("code");

-- CreateIndex
CREATE UNIQUE INDEX "LiveChatThread_guestTokenHash_key" ON "LiveChatThread"("guestTokenHash");

-- CreateIndex
CREATE INDEX "LiveChatThread_status_lastMessageAt_idx" ON "LiveChatThread"("status", "lastMessageAt");

-- CreateIndex
CREATE INDEX "LiveChatThread_userId_lastMessageAt_idx" ON "LiveChatThread"("userId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "LiveChatThread_assignedStaffId_status_lastMessageAt_idx" ON "LiveChatThread"("assignedStaffId", "status", "lastMessageAt");

-- CreateIndex
CREATE INDEX "LiveChatMessage_threadId_createdAt_idx" ON "LiveChatMessage"("threadId", "createdAt");

-- AddForeignKey
ALTER TABLE "LiveChatThread" ADD CONSTRAINT "LiveChatThread_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveChatThread" ADD CONSTRAINT "LiveChatThread_assignedStaffId_fkey" FOREIGN KEY ("assignedStaffId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveChatMessage" ADD CONSTRAINT "LiveChatMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "LiveChatThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveChatMessage" ADD CONSTRAINT "LiveChatMessage_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
