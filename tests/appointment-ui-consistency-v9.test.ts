import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

test("public appointment selection clears stale checked availability until the user checks again", () => {
  const page = read("src/app/appointment/page.tsx");
  const workspace = read("src/components/appointments/public-availability-workspace.tsx");

  assert.match(page, /PublicAvailabilityWorkspace/);
  assert.match(page, /dirtyTitle=\{uiText\(locale, "appointment\.checkLive"\)\}/);
  assert.match(workspace, /"use client"/);
  assert.match(workspace, /closest\("\.appointment-selector-card"\)/);
  assert.match(workspace, /target\.type !== "date"/);
  assert.match(workspace, /setSelectionDirty\(true\)/);
  assert.match(workspace, /selectionDirty \?/);
});

test("queue serial allocation uses max existing serial instead of active appointment count", () => {
  const service = read("src/lib/appointments/service.ts");
  const serial = read("src/lib/appointments/serial.ts");
  const reschedule = read("src/app/api/admin/healthcare/appointments/[appointmentId]/reschedule/route.ts");

  assert.match(service, /nextAppointmentSerialNumber\(tx, doctor\.id, appointmentDate\)/);
  assert.doesNotMatch(service, /const serialNumber = await tx\.appointment\.count/);
  assert.match(serial, /_max: \{ serialNumber: true \}/);
  assert.match(serial, /\(result\._max\.serialNumber \?\? 0\) \+ 1/);
  assert.match(reschedule, /sameQueueDate && current\.serialNumber/);
  assert.match(reschedule, /nextAppointmentSerialNumber\(tx, current\.doctorId, appointmentDate, current\.id\)/);
});

test("database normalizes and protects unique queue serials per doctor and date", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260820172000_appointment_queue_serial_consistency/migration.sql");

  assert.match(schema, /@@unique\(\[doctorId, appointmentDate, serialNumber\]\)/);
  assert.match(migration, /ROW_NUMBER\(\) OVER/);
  assert.match(migration, /PARTITION BY "doctorId", "appointmentDate"/);
  assert.match(migration, /ORDER BY "createdAt" ASC, "id" ASC/);
  assert.match(migration, /CREATE UNIQUE INDEX "Appointment_doctorId_appointmentDate_serialNumber_key"/);
});

test("appointment interfaces call the user-facing value queue serial", () => {
  const files = [
    "src/components/appointments/admin-appointment-list.tsx",
    "src/app/admin/healthcare/appointments/[appointmentId]/page.tsx",
    "src/app/admin/page.tsx",
    "src/app/dashboard/healthcare/appointments/[view]/page.tsx",
    "src/app/admin/healthcare/appointments/[appointmentId]/print/page.tsx",
  ];
  const combined = files.map(read).join("\n");

  assert.match(combined, /Queue serial/);
  assert.doesNotMatch(combined, />Serial<\/th>/);
  assert.doesNotMatch(combined, /label="Serial"/);
});
