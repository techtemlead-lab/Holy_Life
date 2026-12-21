import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  appointmentAccessWhere,
  dataScopeForPermission,
  doctorAccessWhere,
  patientAccessWhere,
} from "../src/lib/appointments/access";
import type { AuthenticatedUser } from "../src/lib/auth/session";
import { ROLE_PRESETS } from "../src/lib/rbac/catalog";

const root = process.cwd();
const read = (relativePath: string) => readFileSync(path.join(root, relativePath), "utf8");

function makeUser(overrides: Partial<AuthenticatedUser>): AuthenticatedUser {
  return {
    id: "user-1",
    name: "Test User",
    email: "test@example.com",
    phone: "01700000000",
    status: "ACTIVE",
    isSuperAdmin: false,
    emailVerifiedAt: new Date(),
    phoneVerifiedAt: new Date(),
    roles: [],
    ...overrides,
  };
}

test("Super Admin receives ALL data scope and unrestricted access filters across clinical and operational resources", () => {
  const superAdmin = makeUser({ id: "owner-1", isSuperAdmin: true });

  assert.equal(dataScopeForPermission(superAdmin, "healthcare.doctors.schedule.manage"), "ALL");
  assert.equal(dataScopeForPermission(superAdmin, "healthcare.appointments.appointment.view"), "ALL");
  assert.deepEqual(appointmentAccessWhere(superAdmin), {});
  assert.deepEqual(doctorAccessWhere(superAdmin, "healthcare.doctors.schedule.manage"), {});
  assert.deepEqual(patientAccessWhere(superAdmin), {});

  const superAdminPage = read("src/app/super-admin/page.tsx");
  assert.match(superAdminPage, /\/super-admin\/administration\/roles/);
  assert.match(superAdminPage, /\/super-admin\/administration\/users/);
  assert.match(superAdminPage, /\/super-admin\/administration\/admins\/create/);
  assert.match(superAdminPage, /db\.prescription\.count/);
  assert.match(superAdminPage, /db\.paymentAccount\.aggregate/);
  assert.match(superAdminPage, /db\.auditLog\.count/);
});

test("DOCTOR role template includes ASSIGNED-scoped own schedule permission and idempotent seed sync", () => {
  const doctorTemplate = ROLE_PRESETS.find((role) => role.code === "DOCTOR");
  assert.ok(doctorTemplate, "DOCTOR role template must exist");
  assert.equal(doctorTemplate.defaultDataScope, "ASSIGNED");
  assert.equal(doctorTemplate.patterns.includes("healthcare.doctors.schedule.manage"), true);
  assert.equal(doctorTemplate.patterns.includes("healthcare.appointments.appointment.view"), true);
  assert.equal(doctorTemplate.patterns.includes("healthcare.prescriptions.*"), true);

  const seed = read("prisma/seed.ts");
  assert.match(seed, /doctor\.schedule-management-permission\.seed-version/);
  assert.match(seed, /healthcare\.doctors\.schedule\.manage/);
});

test("Doctor access filters isolate schedules, appointments, and patients strictly to ASSIGNED doctor userId", () => {
  const doctor = makeUser({
    id: "doctor-user-99",
    roles: [
      {
        code: "DOCTOR",
        name: "Doctor",
        isAdminRole: true,
        isMasterAdmin: false,
        status: "ACTIVE",
        dataScope: "ASSIGNED",
        permissions: [
          "healthcare.doctors.schedule.manage",
          "healthcare.appointments.appointment.view",
          "healthcare.patients.patient.view",
          "healthcare.prescriptions.prescription.create",
        ],
      },
    ],
  });

  assert.equal(dataScopeForPermission(doctor, "healthcare.doctors.schedule.manage"), "ASSIGNED");
  assert.deepEqual(doctorAccessWhere(doctor, "healthcare.doctors.schedule.manage"), {
    userId: "doctor-user-99",
  });
  assert.deepEqual(appointmentAccessWhere(doctor), {
    doctor: { userId: "doctor-user-99" },
  });
  assert.deepEqual(patientAccessWhere(doctor), {
    appointments: { some: { doctor: { userId: "doctor-user-99" } } },
  });

  const adminPage = read("src/app/admin/page.tsx");
  assert.match(adminPage, /href:\s*"\/admin\/healthcare\/schedules"/);
  assert.match(adminPage, /label:\s*"My availability"/);

  const schedulePage = read("src/app/admin/healthcare/schedules/page.tsx");
  assert.match(schedulePage, /ClinicalStatStrip/);
  assert.match(schedulePage, /doctorAccessWhere\(session\.user, "healthcare\.doctors\.schedule\.manage"\)/);

  const apptDetail = read("src/app/admin/healthcare/appointments/[appointmentId]/page.tsx");
  assert.match(apptDetail, /Write Telemedicine Rx/);
  assert.match(apptDetail, /\?tab=prescription/);
});

test("Patient portal surfaces appointment booking, signed prescriptions, and self/clinical health records safely", () => {
  const member = makeUser({
    id: "member-42",
    roles: [
      {
        code: "MEMBER",
        name: "Member",
        isAdminRole: false,
        isMasterAdmin: false,
        status: "ACTIVE",
        dataScope: "OWN",
        permissions: [],
      },
    ],
  });

  assert.equal(dataScopeForPermission(member, "healthcare.doctors.schedule.manage"), "OWN");
  assert.deepEqual(doctorAccessWhere(member, "healthcare.doctors.schedule.manage"), { userId: "member-42" });

  const dashboardQueries = read("src/lib/dashboard/queries.ts");
  assert.match(dashboardQueries, /signedPrescriptionCount/);
  assert.match(dashboardQueries, /recentPrescriptions/);
  assert.match(dashboardQueries, /latestVital/);

  const dashboardPage = read("src/app/dashboard/page.tsx");
  assert.match(dashboardPage, /\/appointment/);
  assert.match(dashboardPage, /\/dashboard\/healthcare\/prescriptions/);
  assert.match(dashboardPage, /\/dashboard\/healthcare\/records/);
  assert.match(dashboardPage, /Signed prescriptions &amp; health records|Signed prescriptions & health records/);

  const rxPage = read("src/app/dashboard/healthcare/prescriptions/page.tsx");
  assert.match(rxPage, /status:\s*"SIGNED"/);
  assert.match(rxPage, /targetType:\s*"OwnPrescriptions"/);
  assert.match(rxPage, /href="\/appointment"/);

  const recordsPage = read("src/app/dashboard/healthcare/records/page.tsx");
  assert.match(recordsPage, /MemberStatStrip/);
  assert.match(recordsPage, /action="\/api\/dashboard\/healthcare\/records\/vitals"/);
  assert.match(recordsPage, /\/api\/dashboard\/healthcare\/records\/history\.csv/);
  assert.match(recordsPage, /targetType:\s*"OwnClinicalRecord"/);
});
