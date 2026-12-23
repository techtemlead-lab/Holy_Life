-- Additive support for manual email course pre-enrollments (claimed on register/login)
CREATE TYPE "PendingCourseEnrollmentStatus" AS ENUM ('PENDING', 'CLAIMED', 'CANCELLED');

CREATE TABLE "PendingCourseEnrollment" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "studentName" TEXT,
    "status" "PendingCourseEnrollmentStatus" NOT NULL DEFAULT 'PENDING',
    "approveWithoutPayment" BOOLEAN NOT NULL DEFAULT false,
    "approvalReason" TEXT,
    "createdById" TEXT,
    "claimedByUserId" TEXT,
    "claimedEnrollmentId" TEXT,
    "claimedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PendingCourseEnrollment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PendingCourseEnrollment_courseId_email_key" ON "PendingCourseEnrollment"("courseId", "email");
CREATE INDEX "PendingCourseEnrollment_email_status_idx" ON "PendingCourseEnrollment"("email", "status");
CREATE INDEX "PendingCourseEnrollment_status_createdAt_idx" ON "PendingCourseEnrollment"("status", "createdAt");

ALTER TABLE "PendingCourseEnrollment"
    ADD CONSTRAINT "PendingCourseEnrollment_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PendingCourseEnrollment"
    ADD CONSTRAINT "PendingCourseEnrollment_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PendingCourseEnrollment"
    ADD CONSTRAINT "PendingCourseEnrollment_claimedByUserId_fkey"
    FOREIGN KEY ("claimedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
