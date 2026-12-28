-- Restore Admin Panel navigation visibility for Doctors, Departments, and Schedules.
-- Safe, idempotent, non-destructive data update that preserves all other hidden routes.
BEGIN;

UPDATE "SystemSetting"
SET "value" = jsonb_set(
      "value",
      '{ADMIN_PANEL}',
      COALESCE(
        (
          SELECT jsonb_agg(elem)
          FROM jsonb_array_elements_text("value"->'ADMIN_PANEL') AS elem
          WHERE elem NOT IN (
            '/admin/healthcare/doctors',
            '/admin/healthcare/departments',
            '/admin/healthcare/schedules'
          )
        ),
        '[]'::jsonb
      ),
      TRUE
    ),
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'navigation.visibility.v1'
  AND jsonb_typeof("value"->'ADMIN_PANEL') = 'array';

UPDATE "NavigationItem"
SET "isVisible" = TRUE,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" IN (
  'admin.healthcare',
  'admin.healthcare.doctors',
  'admin.healthcare.departments',
  'admin.healthcare.schedules'
);

COMMIT;
