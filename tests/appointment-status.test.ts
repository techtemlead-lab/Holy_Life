import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  availableAppointmentTransitions,
  canTransitionAppointment,
  requiredPermissionForAppointmentStatus,
} from "../src/lib/appointments/status";
import { ROLE_PRESETS } from "../src/lib/rbac/catalog";

test("pending appointment can be confirmed or cancelled", () => {
  assert.equal(canTransitionAppointment("PENDING", "CONFIRMED"), true);
  assert.equal(canTransitionAppointment("PENDING", "CANCELLED"), true);
  assert.equal(canTransitionAppointment("PENDING", "COMPLETED"), false);
});

test("confirmed appointment follows reception and direct completion workflow", () => {
  assert.equal(canTransitionAppointment("CONFIRMED", "CHECKED_IN"), true);
  assert.equal(canTransitionAppointment("CONFIRMED", "COMPLETED"), true);
  assert.equal(canTransitionAppointment("CHECKED_IN", "IN_CONSULTATION"), true);
  assert.equal(canTransitionAppointment("CHECKED_IN", "COMPLETED"), true);
  assert.equal(canTransitionAppointment("IN_CONSULTATION", "COMPLETED"), true);
});

test("final appointment states cannot reopen", () => {
  assert.deepEqual(availableAppointmentTransitions("COMPLETED"), []);
  assert.deepEqual(availableAppointmentTransitions("CANCELLED"), []);
  assert.deepEqual(availableAppointmentTransitions("NO_SHOW"), []);
});

test("appointment status transitions map cleanly to permissions and DOCTOR preset allows confirm/cancel in ASSIGNED scope", () => {
  assert.equal(requiredPermissionForAppointmentStatus("CONFIRMED"), "healthcare.appointments.appointment.confirm");
  assert.equal(requiredPermissionForAppointmentStatus("CANCELLED"), "healthcare.appointments.appointment.cancel");
  assert.equal(requiredPermissionForAppointmentStatus("COMPLETED"), "healthcare.appointments.appointment.complete");
  assert.equal(requiredPermissionForAppointmentStatus("CHECKED_IN"), "healthcare.appointments.appointment.edit");
  assert.equal(requiredPermissionForAppointmentStatus("IN_CONSULTATION"), "healthcare.appointments.appointment.edit");
  assert.equal(requiredPermissionForAppointmentStatus("NO_SHOW"), "healthcare.appointments.appointment.edit");

  const doctorPreset = ROLE_PRESETS.find((role) => role.code === "DOCTOR");
  assert.ok(doctorPreset);
  assert.equal(doctorPreset.defaultDataScope, "ASSIGNED");
  assert.ok(doctorPreset.patterns.includes("healthcare.appointments.appointment.confirm"));
  assert.ok(doctorPreset.patterns.includes("healthcare.appointments.appointment.cancel"));

  const detailPage = readFileSync("src/app/admin/healthcare/appointments/[appointmentId]/page.tsx", "utf8");
  assert.match(detailPage, /requiredPermissionForAppointmentStatus/);
});
