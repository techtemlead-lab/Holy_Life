-- AlterTable
ALTER TABLE "LiveChatThread" ADD COLUMN "visitorIp" TEXT;
ALTER TABLE "LiveChatThread" ADD COLUMN "visitorUserAgent" TEXT;

-- CreateIndex
CREATE INDEX "LiveChatThread_visitorIp_idx" ON "LiveChatThread"("visitorIp");
