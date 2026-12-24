import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  CONSULTATION_RECORDING_MAX_BYTES,
  canViewerAccessRecording,
  canViewerDeleteRecording,
  formatRecordingDuration,
  formatRecordingSize,
  resolveRecordingVisibility,
  validateRecordingBinary,
} from "../src/lib/consultation/recordings";

const read = (relativePath: string) =>
  readFileSync(path.join(process.cwd(), relativePath), "utf8");

test("recording visibility enforces exact doctor-shared vs patient-private rules", () => {
  assert.equal(resolveRecordingVisibility("doctor"), "BOTH");
  assert.equal(resolveRecordingVisibility("patient"), "PATIENT_ONLY");

  const doctorRec = { visibility: "BOTH" as const, recordedByUserId: "u-doc" };
  const patientRec = { visibility: "PATIENT_ONLY" as const, recordedByUserId: "u-pat" };

  // Doctor recording is visible to BOTH doctor and patient
  assert.equal(canViewerAccessRecording(doctorRec, { userId: "u-doc", role: "doctor" }), true);
  assert.equal(canViewerAccessRecording(doctorRec, { userId: "u-pat", role: "patient" }), true);

  // Patient recording is visible ONLY to that patient (NEVER doctor, NEVER other patient)
  assert.equal(canViewerAccessRecording(patientRec, { userId: "u-pat", role: "patient" }), true);
  assert.equal(canViewerAccessRecording(patientRec, { userId: "u-doc", role: "doctor" }), false);
  assert.equal(canViewerAccessRecording(patientRec, { userId: "u-other", role: "patient" }), false);

  // Deletion rules
  assert.equal(canViewerDeleteRecording(patientRec, { userId: "u-pat" }), true);
  assert.equal(canViewerDeleteRecording(patientRec, { userId: "u-doc", isSuperAdmin: true }), false);
  assert.equal(canViewerDeleteRecording(doctorRec, { userId: "u-doc" }), true);
  assert.equal(canViewerDeleteRecording(doctorRec, { userId: "u-pat" }), false);
  assert.equal(canViewerDeleteRecording(doctorRec, { userId: "u-admin", isSuperAdmin: true }), true);
});

test("validateRecordingBinary validates WebM EBML and MP4 ftyp signatures and rejects bad payloads", () => {
  const validWebm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  assert.deepEqual(validateRecordingBinary(validWebm, "video/webm;codecs=vp9,opus"), {
    ok: true,
    mimeType: "video/webm",
  });

  const validMp4 = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
  assert.deepEqual(validateRecordingBinary(validMp4, "video/mp4"), {
    ok: true,
    mimeType: "video/mp4",
  });

  assert.equal(validateRecordingBinary(validWebm, "video/avi").ok, false);
  assert.equal(validateRecordingBinary(new Uint8Array([1, 2, 3]), "video/webm").ok, false);
  assert.equal(
    validateRecordingBinary(new Uint8Array(16).fill(0x55), "video/webm").ok,
    false,
  );
  assert.equal(
    validateRecordingBinary(new Uint8Array(CONSULTATION_RECORDING_MAX_BYTES + 1), "video/webm").ok,
    false,
  );

  assert.equal(formatRecordingDuration(75), "01:15");
  assert.equal(formatRecordingSize(2 * 1024 * 1024), "2.0 MB");
});

test("recording API routes enforce Super Admin policy, private storage, Range streaming, and audit logging", () => {
  const policyRoute = read("src/app/api/super-admin/healthcare/recording-access/route.ts");
  assert.match(policyRoute, /assertSameOrigin\(request\)/);
  assert.match(policyRoute, /if \(!session\?\.user\.isSuperAdmin\)/);
  assert.match(policyRoute, /setDoctorRecordingAccess/);
  assert.match(policyRoute, /writeAuditLog/);

  const listUploadRoute = read("src/app/api/consultation/[roomId]/recordings/route.ts");
  assert.match(listUploadRoute, /assertSameOrigin\(request\)/);
  assert.match(listUploadRoute, /if \(!access\.canRecord\)/);
  assert.match(listUploadRoute, /saveConsultationRecording/);
  assert.match(listUploadRoute, /no-store/);
  assert.match(listUploadRoute, /writeAuditLog/);

  const streamDeleteRoute = read("src/app/api/consultation/[roomId]/recordings/[recordingId]/route.ts");
  assert.match(streamDeleteRoute, /Accept-Ranges/);
  assert.match(streamDeleteRoute, /status:\s*206/);
  assert.match(streamDeleteRoute, /no-store/);
  assert.match(streamDeleteRoute, /assertSameOrigin\(request\)/);
  assert.match(streamDeleteRoute, /deleteConsultationRecording/);

  const service = read("src/lib/consultation/recordings-service.ts");
  assert.match(service, /isPublic:\s*false/);
  assert.match(service, /canViewerAccessRecording/);
  assert.match(service, /canViewerDeleteRecording/);
});

test("recording controls stay client-safe and wired into Super Admin, Doctor, Patient, and Video Room UI", () => {
  assert.doesNotMatch(read("src/lib/consultation/recordings.ts"), /@\/lib\/db/);
  assert.doesNotMatch(read("src/lib/consultation/call-recorder.ts"), /@\/lib\/db/);
  assert.match(read("src/app/consultation/[roomId]/page.tsx"), /canRecord=\{access\.canRecord\}/);
  assert.match(read("src/components/consultation/webrtc-video-room.tsx"), /createCompositeCallRecorder/);
  assert.match(read("src/components/consultation/webrtc-video-room.tsx"), /recording-status/);
  assert.match(read("src/app/super-admin/departments/healthcare/page.tsx"), /Video call recording access/);
  assert.match(read("src/app/admin/healthcare/doctors/[doctorId]/page.tsx"), /Video call recording access/);
  assert.match(read("src/app/admin/healthcare/appointments/[appointmentId]/page.tsx"), /ConsultationRecordingsCard/);
  assert.match(read("src/app/dashboard/healthcare/appointments/[view]/page.tsx"), /ConsultationRecordingsCard/);
});
