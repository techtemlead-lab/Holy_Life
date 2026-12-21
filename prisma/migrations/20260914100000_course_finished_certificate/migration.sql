-- Course finished flag controlling learner certificate unlock
ALTER TABLE "Course" ADD COLUMN IF NOT EXISTS "isFinished" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Course" ADD COLUMN IF NOT EXISTS "finishedAt" TIMESTAMP(3);
