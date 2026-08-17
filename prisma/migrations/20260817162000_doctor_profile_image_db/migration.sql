-- Store doctor profile photos as PostgreSQL binary data rather than external URLs.
CREATE TABLE "DoctorProfileImage" (
    "id" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DoctorProfileImage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DoctorProfileImage_doctorId_key" ON "DoctorProfileImage"("doctorId");

ALTER TABLE "DoctorProfileImage"
ADD CONSTRAINT "DoctorProfileImage_doctorId_fkey"
FOREIGN KEY ("doctorId") REFERENCES "DoctorProfile"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
