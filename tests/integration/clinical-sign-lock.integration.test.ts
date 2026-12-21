import "./helpers";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { AuthenticatedUser } from "../../src/lib/auth/session";
import {
  ClinicalError,
  createPrescriptionDraft,
  createPrescriptionRevision,
  recordPatientVital,
  saveClinicalEncounter,
  signPrescription,
  updatePrescriptionDraft,
  voidPrescription,
} from "../../src/lib/clinical/service";
import { cleanupUserResidue, disconnectLiveDb, getLiveDb, uniqueTag } from "./helpers";

after(async () => {
  await disconnectLiveDb();
});

function doctorActor(user: { id: string; name: string; email: string | null }): AuthenticatedUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: null,
    status: "ACTIVE",
    isSuperAdmin: false,
    emailVerifiedAt: new Date(),
    phoneVerifiedAt: null,
    roles: [
      {
        code: "DOCTOR",
        name: "Doctor",
        isAdminRole: true,
        isMasterAdmin: false,
        status: "ACTIVE",
        dataScope: "ASSIGNED",
        permissions: [
          "healthcare.patients.clinical-record.edit",
          "healthcare.prescriptions.prescription.create",
          "healthcare.prescriptions.prescription.edit",
          "healthcare.prescriptions.prescription.sign",
        ],
      },
    ],
  };
}

test("Clinical integration: check-in gate, vitals BMI, prescription sign & lock immutability, revision, and void", async () => {
  const db = await getLiveDb();
  const tag = uniqueTag("clin");

  let departmentId = "";
  let doctorUserId = "";
  let otherDoctorUserId = "";
  let patientUserId = "";
  let doctorProfileId = "";
  let otherDoctorProfileId = "";
  let patientProfileId = "";
  let appointmentId = "";

  try {
    const dept = await db.medicalDepartment.create({
      data: { code: `DEPT-${tag}`.toUpperCase(), slug: `dept-${tag}`, name: `Dept ${tag}`, isActive: true },
    });
    departmentId = dept.id;

    const [docUser, otherDocUser, patUser] = await Promise.all([
      db.user.create({
        data: { name: `Dr Assigned ${tag}`, email: `doc-${tag}@integration.test`, status: "ACTIVE" },
      }),
      db.user.create({
        data: { name: `Dr Other ${tag}`, email: `other-doc-${tag}@integration.test`, status: "ACTIVE" },
      }),
      db.user.create({
        data: {
          name: `Patient ${tag}`,
          email: `pat-${tag}@integration.test`,
          phone: `019${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
          status: "ACTIVE",
        },
      }),
    ]);
    doctorUserId = docUser.id;
    otherDoctorUserId = otherDocUser.id;
    patientUserId = patUser.id;

    const [docProfile, otherDocProfile, patProfile] = await Promise.all([
      db.doctorProfile.create({
        data: {
          userId: docUser.id,
          departmentId: dept.id,
          code: `DOC-${tag}`.toUpperCase(),
          slug: `doc-${tag}`,
          name: docUser.name,
          specialization: "Internal Medicine",
          status: "ACTIVE",
        },
      }),
      db.doctorProfile.create({
        data: {
          userId: otherDocUser.id,
          departmentId: dept.id,
          code: `ODOC-${tag}`.toUpperCase(),
          slug: `odoc-${tag}`,
          name: otherDocUser.name,
          specialization: "Nutrition",
          status: "ACTIVE",
        },
      }),
      db.patientProfile.create({
        data: {
          userId: patUser.id,
          patientCode: `PAT-${tag}`.toUpperCase(),
          name: patUser.name,
          phone: patUser.phone!,
        },
      }),
    ]);
    doctorProfileId = docProfile.id;
    otherDoctorProfileId = otherDocProfile.id;
    patientProfileId = patProfile.id;

    const appointment = await db.appointment.create({
      data: {
        code: `APT-${tag}`.toUpperCase(),
        patientId: patProfile.id,
        userId: patUser.id,
        doctorId: docProfile.id,
        departmentId: dept.id,
        appointmentDate: new Date("2026-12-15T00:00:00.000Z"),
        startTime: "10:00",
        endTime: "10:30",
        patientName: patProfile.name,
        patientPhone: patProfile.phone,
        status: "PENDING",
      },
    });
    appointmentId = appointment.id;

    const assignedActor = doctorActor(docUser);
    const otherActor = doctorActor(otherDocUser);

    const rxInput = {
      appointmentId: appointment.id,
      symptoms: "Mild fatigue",
      diagnosis: "Vitamin D deficiency",
      clinicalNotes: "Advise sunlight exposure",
      advice: "Hydrate daily",
      followUpDate: "2026-12-29",
      lifestyleAdvice: "Morning walk 20 mins",
      dietAdvice: "High-protein balanced diet",
      exerciseAdvice: "Light stretching",
      investigationAdvice: "Serum 25(OH)D after 4 weeks",
      items: [
        {
          medicineName: "Cholecalciferol 2000 IU",
          genericName: "Vitamin D3",
          strength: "2000 IU",
          dose: "1 capsule",
          route: "Oral",
          frequency: "Once daily",
          duration: "30 days",
          quantity: "30",
          instructions: "After lunch",
        },
      ],
    };

    // Prescription cannot be created before patient check-in
    await assert.rejects(() => createPrescriptionDraft(assignedActor, rxInput), ClinicalError);

    await db.appointment.update({
      where: { id: appointment.id },
      data: { status: "CHECKED_IN", checkedInAt: new Date() },
    });

    // Save clinical encounter & vitals (auto-calculates BMI)
    await saveClinicalEncounter(assignedActor, appointment.id, {
      symptoms: rxInput.symptoms,
      diagnosis: rxInput.diagnosis,
      clinicalNotes: rxInput.clinicalNotes,
      advice: rxInput.advice,
      followUpDate: rxInput.followUpDate,
    });
    const vital = await recordPatientVital(assignedActor, patProfile.id, {
      appointmentId: appointment.id,
      heightCm: 170,
      weightKg: 68,
      temperatureC: 36.8,
      pulseBpm: 74,
      systolicMmHg: 118,
      diastolicMmHg: 78,
      respiratoryRate: 16,
      oxygenSaturation: 99,
      bloodGlucoseMgDl: 94,
      notes: "Baseline visit vitals",
    });
    assert.equal(Number(vital.bmi), 23.53);

    // Draft creation and update
    const draft = await createPrescriptionDraft(assignedActor, rxInput);
    assert.equal(draft.status, "DRAFT");
    assert.equal(draft.version, 1);
    assert.equal(draft.items.length, 1);

    const updatedDraft = await updatePrescriptionDraft(assignedActor, draft.id, {
      ...rxInput,
      diagnosis: "Confirmed Vitamin D deficiency",
    });
    assert.equal(updatedDraft.diagnosis, "Confirmed Vitamin D deficiency");

    // Unauthorized doctor cannot sign
    await assert.rejects(() => signPrescription(otherActor, draft.id), ClinicalError);

    // Assigned doctor signs -> immutable lock
    const signed = await signPrescription(assignedActor, draft.id);
    assert.equal(signed.status, "SIGNED");
    assert.equal(signed.signedById, docUser.id);
    assert.ok(signed.signedAt);

    // Signed prescription cannot be edited directly
    await assert.rejects(
      () => updatePrescriptionDraft(assignedActor, draft.id, rxInput),
      ClinicalError,
    );

    // Revision v2 starts as DRAFT linked to signed v1; duplicate revision rejected
    const v2 = await createPrescriptionRevision(assignedActor, draft.id);
    assert.equal(v2.version, 2);
    assert.equal(v2.status, "DRAFT");
    assert.equal(v2.supersedesId, draft.id);
    await assert.rejects(() => createPrescriptionRevision(assignedActor, draft.id), ClinicalError);

    // Void signed v1
    const voided = await voidPrescription(assignedActor, draft.id, "Replaced by v2 revision");
    assert.equal(voided.status, "VOIDED");
    assert.equal(voided.voidReason, "Replaced by v2 revision");
  } finally {
    const rxRows = appointmentId
      ? await db.prescription.findMany({
          where: { appointmentId },
          select: { id: true, supersedesId: true },
        })
      : [];
    const rxIds = rxRows.map((row) => row.id);
    if (rxIds.length) {
      await db.prescriptionItem.deleteMany({ where: { prescriptionId: { in: rxIds } } });
      await db.prescription.deleteMany({ where: { id: { in: rxIds }, supersedesId: { not: null } } });
      await db.prescription.deleteMany({ where: { id: { in: rxIds } } });
    }
    if (patientProfileId) {
      await db.patientVital.deleteMany({ where: { patientId: patientProfileId } });
      await db.clinicalEncounter.deleteMany({ where: { patientId: patientProfileId } });
    }
    if (appointmentId) await db.appointment.deleteMany({ where: { id: appointmentId } });
    if (patientProfileId) {
      await db.patientClinicalProfile.deleteMany({ where: { patientId: patientProfileId } });
      await db.patientProfile.deleteMany({ where: { id: patientProfileId } });
    }
    const docIds = [doctorProfileId, otherDoctorProfileId].filter(Boolean);
    if (docIds.length) await db.doctorProfile.deleteMany({ where: { id: { in: docIds } } });
    if (departmentId) await db.medicalDepartment.deleteMany({ where: { id: departmentId } });
    const userIds = [doctorUserId, otherDoctorUserId, patientUserId].filter(Boolean);
    if (userIds.length) {
      await cleanupUserResidue(db, userIds);
      await db.user.deleteMany({ where: { id: { in: userIds } } });
    }
  }
});
