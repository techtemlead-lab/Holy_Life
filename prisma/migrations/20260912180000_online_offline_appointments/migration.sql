CREATE TYPE "AppointmentConsultationMode" AS ENUM ('OFFLINE', 'ONLINE');
CREATE TYPE "ScheduleConsultationMode" AS ENUM ('BOTH', 'OFFLINE', 'ONLINE');

ALTER TABLE "DoctorSchedule"
  ADD COLUMN "consultationMode" "ScheduleConsultationMode" NOT NULL DEFAULT 'BOTH';

ALTER TABLE "DoctorAvailabilityOverride"
  ADD COLUMN "consultationMode" "ScheduleConsultationMode" NOT NULL DEFAULT 'BOTH';

ALTER TABLE "Appointment"
  ADD COLUMN "consultationMode" "AppointmentConsultationMode" NOT NULL DEFAULT 'OFFLINE',
  ADD COLUMN "meetingUrl" TEXT,
  ADD COLUMN "meetingNotes" TEXT;
