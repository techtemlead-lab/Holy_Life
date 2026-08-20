-- Pending requests and released appointments must not hold confirmed capacity seats.
-- Preserve every appointment row while moving non-capacity records to unique negative technical slot numbers.
WITH ranked_non_capacity AS (
  SELECT
    "id",
    (ROW_NUMBER() OVER (
      PARTITION BY "doctorId", "appointmentDate", "startTime"
      ORDER BY "createdAt" ASC, "id" ASC
    ))::INTEGER AS "negativeRank"
  FROM "Appointment"
  WHERE "status" IN ('PENDING', 'CANCELLED', 'NO_SHOW')
)
UPDATE "Appointment" AS appointment
SET "slotNumber" = -ranked_non_capacity."negativeRank"
FROM ranked_non_capacity
WHERE appointment."id" = ranked_non_capacity."id";
