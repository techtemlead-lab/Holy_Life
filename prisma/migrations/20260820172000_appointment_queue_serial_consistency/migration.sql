-- Queue serials are user-facing identifiers and must stay unique per doctor and appointment date.
-- Normalize existing rows deterministically without deleting appointment history.
WITH ranked_queue AS (
  SELECT
    "id",
    (ROW_NUMBER() OVER (
      PARTITION BY "doctorId", "appointmentDate"
      ORDER BY "createdAt" ASC, "id" ASC
    ))::INTEGER AS "queueSerial"
  FROM "Appointment"
)
UPDATE "Appointment" AS appointment
SET "serialNumber" = ranked_queue."queueSerial"
FROM ranked_queue
WHERE appointment."id" = ranked_queue."id";

CREATE UNIQUE INDEX "Appointment_doctorId_appointmentDate_serialNumber_key"
ON "Appointment"("doctorId", "appointmentDate", "serialNumber");
