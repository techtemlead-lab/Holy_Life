-- Add optional unique username for direct username/email + password login
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "username" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "User_username_key" ON "User"("username");

-- Mark existing contacts verified so no legacy account is blocked by verification checks
UPDATE "User"
SET "emailVerifiedAt" = COALESCE("emailVerifiedAt", "createdAt")
WHERE "email" IS NOT NULL AND "emailVerifiedAt" IS NULL;

UPDATE "User"
SET "phoneVerifiedAt" = COALESCE("phoneVerifiedAt", "createdAt")
WHERE "phone" IS NOT NULL AND "phoneVerifiedAt" IS NULL;
