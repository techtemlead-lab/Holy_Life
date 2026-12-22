CREATE TABLE IF NOT EXISTS "BlockedIp" (
  "id" TEXT NOT NULL,
  "ipAddress" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'AUTO',
  "hitCount" INTEGER NOT NULL DEFAULT 1,
  "blockedUntil" TIMESTAMP(3),
  "blockedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "BlockedIp_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "BlockedIp_ipAddress_key" ON "BlockedIp"("ipAddress");
CREATE INDEX IF NOT EXISTS "BlockedIp_blockedUntil_idx" ON "BlockedIp"("blockedUntil");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'BlockedIp_blockedById_fkey'
  ) THEN
    ALTER TABLE "BlockedIp"
      ADD CONSTRAINT "BlockedIp_blockedById_fkey"
      FOREIGN KEY ("blockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
