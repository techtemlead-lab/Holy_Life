import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  appointmentConsumesCapacity,
  nextCapacitySlotNumber,
  nextNonCapacitySlotNumber,
} from "../src/lib/appointments/availability";

const root = process.cwd();
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

test("capacity ownership begins at confirmation rather than pending request", () => {
  assert.equal(appointmentConsumesCapacity("PENDING"), false);
  assert.equal(appointmentConsumesCapacity("CONFIRMED"), true);
  assert.equal(appointmentConsumesCapacity("CHECKED_IN"), true);
  assert.equal(appointmentConsumesCapacity("IN_CONSULTATION"), true);
  assert.equal(appointmentConsumesCapacity("COMPLETED"), true);
  assert.equal(appointmentConsumesCapacity("CANCELLED"), false);
  assert.equal(appointmentConsumesCapacity("NO_SHOW"), false);
});

test("confirmed seats ignore pending markers but never exceed configured capacity", () => {
  const appointments = [
    { slotNumber: -1, status: "PENDING" as const },
    { slotNumber: -2, status: "PENDING" as const },
    { slotNumber: 1, status: "CONFIRMED" as const },
  ];
  assert.equal(nextCapacitySlotNumber(appointments, 2), 2);
  assert.equal(nextCapacitySlotNumber([...appointments, { slotNumber: 2, status: "CHECKED_IN" as const }], 2), null);
});

test("pending and released records receive unique negative technical slot numbers", () => {
  assert.equal(nextNonCapacitySlotNumber([{ slotNumber: 1 }, { slotNumber: -1 }, { slotNumber: -2 }]), -3);
});

test("public requests stay pending without reserving a positive capacity seat", () => {
  const source = read("src/lib/appointments/service.ts");
  assert.match(source, /input\.initialStatus === "CONFIRMED"[\s\S]*nextCapacitySlotNumber/);
  assert.match(source, /nextNonCapacitySlotNumber\(appointmentsAtTime\)/);
  assert.match(source, /Positive slot numbers are confirmed capacity seats/);
});

test("admin confirmation rechecks capacity in a serializable transaction", () => {
  const source = read("src/app/api/admin/healthcare/appointments/[appointmentId]/status/route.ts");
  assert.match(source, /statusRaw === "CONFIRMED" && current\.status === "PENDING"/);
  assert.match(source, /buildAppointmentSlots/);
  assert.match(source, /nextCapacitySlotNumber/);
  assert.match(source, /TransactionIsolationLevel\.Serializable/);
  assert.match(source, /This slot is already full\. Reschedule this request before confirming it\./);
});

test("cancellation and no-show free the positive seat while preserving history", () => {
  const adminStatus = read("src/app/api/admin/healthcare/appointments/[appointmentId]/status/route.ts");
  const patientCancel = read("src/app/api/dashboard/appointments/[appointmentId]/cancel/route.ts");
  assert.match(adminStatus, /statusRaw === "CANCELLED" \|\| statusRaw === "NO_SHOW"/);
  assert.match(adminStatus, /nextNonCapacitySlotNumber/);
  assert.match(patientCancel, /nextNonCapacitySlotNumber/);
  assert.match(patientCancel, /status: "CANCELLED"/);
});

test("existing non-capacity UAT records are normalized without deleting appointments", () => {
  const migration = read("prisma/migrations/20260820154500_appointment_confirmation_capacity/migration.sql");
  assert.match(migration, /WHERE "status" IN \('PENDING', 'CANCELLED', 'NO_SHOW'\)/);
  assert.match(migration, /SET "slotNumber" = -ranked_non_capacity\."negativeRank"/);
  assert.doesNotMatch(migration, /DELETE FROM "Appointment"/i);
  assert.doesNotMatch(migration, /DROP TABLE/i);
});
