-- Additive fields for Super Admin course enrollment approval without payment
ALTER TABLE "CourseEnrollment" ADD COLUMN "superAdminApprovedAt" TIMESTAMP(3);
ALTER TABLE "CourseEnrollment" ADD COLUMN "superAdminApprovedById" TEXT;
ALTER TABLE "CourseEnrollment" ADD COLUMN "superAdminApprovalReason" TEXT;

CREATE INDEX "CourseEnrollment_superAdminApprovedAt_idx" ON "CourseEnrollment"("superAdminApprovedAt");

ALTER TABLE "CourseEnrollment"
  ADD CONSTRAINT "CourseEnrollment_superAdminApprovedById_fkey"
  FOREIGN KEY ("superAdminApprovedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
