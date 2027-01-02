import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  buildAppointmentSlots,
  buildOfflineChamberSessions,
  findOfflineChamberSession,
} from "../src/lib/appointments/availability";
import { addDaysToDateInput, todayInDhaka } from "../src/lib/appointments/time";
import {
  detectConsultationChannel,
  meetingPlatformLabel,
  readOnlineConsultationChannel,
  validateAppointmentForm,
  validateMeetingUrl,
} from "../src/lib/appointments/validation";

const root = process.cwd();
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

test("offline chamber sessions assign sequential serials without requiring time slots", () => {
  const schedules = [
    {
      id: "s-chamber",
      weekday: 2, // Tuesday in 2026-12-22
      startTime: "17:00",
      endTime: "21:00",
      slotMinutes: 30,
      maxPatients: 1,
      consultationMode: "OFFLINE" as const,
      isActive: true,
    },
    {
      id: "s-online",
      weekday: 2,
      startTime: "10:00",
      endTime: "12:00",
      slotMinutes: 30,
      maxPatients: 1,
      consultationMode: "ONLINE" as const,
      isActive: true,
    },
  ];

  const sessionsEmpty = buildOfflineChamberSessions({
    date: "2026-12-22",
    schedules,
    overrides: [],
    bookings: [],
  });
  assert.equal(sessionsEmpty.length, 1);
  assert.equal(sessionsEmpty[0]?.startTime, "17:00");
  assert.equal(sessionsEmpty[0]?.endTime, "21:00");
  assert.equal(sessionsEmpty[0]?.nextSerial, 1);
  assert.ok((sessionsEmpty[0]?.capacity ?? 0) >= 30);

  const sessionsWithBookings = buildOfflineChamberSessions({
    date: "2026-12-22",
    schedules,
    overrides: [],
    bookings: [
      { startTime: "17:00", status: "CONFIRMED", consultationMode: "OFFLINE", serialNumber: 1 },
      { startTime: "17:00", status: "PENDING", consultationMode: "OFFLINE", serialNumber: 2 },
    ],
  });
  assert.equal(sessionsWithBookings[0]?.nextSerial, 3);
  assert.equal(sessionsWithBookings[0]?.totalBooked, 2);
  assert.equal(sessionsWithBookings[0]?.confirmedCount, 1);
  assert.ok((findOfflineChamberSession(sessionsWithBookings)?.remaining ?? 0) > 0);
});

test("online slot builder excludes OFFLINE-only windows and ignores offline bookings", () => {
  const schedules = [
    {
      id: "s-offline",
      weekday: 2,
      startTime: "17:00",
      endTime: "21:00",
      slotMinutes: 30,
      maxPatients: 1,
      consultationMode: "OFFLINE" as const,
      isActive: true,
    },
    {
      id: "s-both",
      weekday: 2,
      startTime: "10:00",
      endTime: "11:00",
      slotMinutes: 30,
      maxPatients: 1,
      consultationMode: "BOTH" as const,
      isActive: true,
    },
  ];

  const onlineSlots = buildAppointmentSlots({
    date: "2026-12-22",
    schedules,
    overrides: [],
    bookings: [{ startTime: "10:00", status: "CONFIRMED", consultationMode: "OFFLINE" }],
    mode: "ONLINE",
  });

  assert.deepEqual(
    onlineSlots.map((slot) => ({ startTime: slot.startTime, available: slot.available })),
    [
      { startTime: "10:00", available: 1 },
      { startTime: "10:30", available: 1 },
    ],
  );
});

test("validation allows OFFLINE booking without startTime but requires startTime for ONLINE", () => {
  const tomorrow = addDaysToDateInput(todayInDhaka(), 1);
  const base = {
    doctorId: "doc-1",
    date: tomorrow,
    patientName: "Rahim Uddin",
    patientPhone: "01712345678",
    patientEmail: "rahim@example.com",
    serviceType: "Consultation",
    reason: null,
  };

  assert.equal(
    validateAppointmentForm({ ...base, consultationMode: "OFFLINE", startTime: "" }),
    null,
  );
  assert.equal(
    validateAppointmentForm({ ...base, consultationMode: "ONLINE", startTime: "" }),
    "Select an available online appointment time.",
  );
  assert.equal(
    validateAppointmentForm({ ...base, consultationMode: "ONLINE", startTime: "10:30" }),
    null,
  );
});

test("meeting URL validator permits HTTPS Zoom/Meet links and rejects unsafe protocols", () => {
  const meet = validateMeetingUrl("https://meet.google.com/abc-defg-hij");
  assert.equal(meet.valid, true);
  assert.equal(meet.value, "https://meet.google.com/abc-defg-hij");
  assert.equal(meetingPlatformLabel(meet.value), "Google Meet");

  const zoom = validateMeetingUrl("https://us05web.zoom.us/j/123456789");
  assert.equal(zoom.valid, true);
  assert.equal(meetingPlatformLabel(zoom.value), "Zoom");
  assert.equal(detectConsultationChannel(zoom.value), "ZOOM");

  const whatsappDirect = validateMeetingUrl("https://wa.me/8801711000000");
  assert.equal(whatsappDirect.valid, true);
  assert.equal(meetingPlatformLabel(whatsappDirect.value), "WhatsApp");
  assert.equal(detectConsultationChannel(whatsappDirect.value), "WHATSAPP");

  const whatsappCall = validateMeetingUrl("https://call.whatsapp.com/video/abc123");
  assert.equal(whatsappCall.valid, true);
  assert.equal(meetingPlatformLabel(whatsappCall.value), "WhatsApp");
  assert.equal(detectConsultationChannel(whatsappCall.value), "WHATSAPP");

  assert.equal(detectConsultationChannel("https://meet.jit.si/holylife-room"), "OTHER");
  assert.equal(detectConsultationChannel(null), "IN_APP");
  assert.equal(readOnlineConsultationChannel("whatsapp"), "WHATSAPP");
  assert.equal(readOnlineConsultationChannel("invalid"), null);

  assert.deepEqual(validateMeetingUrl("   "), { valid: true, value: null });
  assert.equal(validateMeetingUrl("", { required: true, channel: "ZOOM" }).valid, false);
  assert.match(
    validateMeetingUrl("", { required: true, channel: "WHATSAPP" }).error ?? "",
    /WhatsApp/,
  );
  assert.equal(validateMeetingUrl("http://meet.google.com/abc-defg-hij").valid, false);
  assert.equal(validateMeetingUrl("javascript:alert(1)").valid, false);
  assert.equal(validateMeetingUrl("not a url").valid, false);
});

test("meeting link route, doctor time rewrite, and booking mode UI enforce security & UX contracts", () => {
  const meetingRoute = read("src/app/api/admin/healthcare/appointments/[appointmentId]/meeting/route.ts");
  assert.match(meetingRoute, /assertSameOrigin\(request\)/);
  assert.match(meetingRoute, /healthcare\.appointments\.appointment\.edit/);
  assert.match(meetingRoute, /appointmentAccessWhere/);
  assert.match(meetingRoute, /validateMeetingUrl/);
  assert.match(meetingRoute, /writeAuditLog/);
  assert.match(meetingRoute, /createDashboardNotification/);

  const rescheduleRoute = read("src/app/api/admin/healthcare/appointments/[appointmentId]/reschedule/route.ts");
  assert.match(rescheduleRoute, /customStartTime/);
  assert.match(rescheduleRoute, /customEndTime/);
  assert.match(rescheduleRoute, /consultationMode/);
  assert.match(rescheduleRoute, /Only appointment time can be changed; the appointment date cannot be modified\./);

  const statusRoute = read("src/app/api/admin/healthcare/appointments/[appointmentId]/status/route.ts");
  assert.match(statusRoute, /validateMeetingUrl/);
  assert.match(statusRoute, /meetingUrl/);
  assert.match(statusRoute, /meetingPlatformLabel/);

  const directoryFilters = read("src/components/appointments/appointment-directory-filters.tsx");
  assert.match(directoryFilters, /Filter appointments by consultation mode/);
  assert.match(directoryFilters, /value="ONLINE"/);
  assert.match(directoryFilters, /value="OFFLINE"/);

  const adminList = read("src/components/appointments/admin-appointment-list.tsx");
  const appointmentsWorkspace = read("src/components/clinical/appointments-workspace.tsx");
  assert.match(adminList, /filters\.consultationMode = consultationMode/);
  assert.match(adminList, /mode: consultationMode \?\? ""/);
  assert.match(adminList, /filters\.status = \{ in: ACTIVE_QUEUE_STATUSES \}/);
  assert.match(appointmentsWorkspace, /Mark done/);
  assert.match(appointmentsWorkspace, /name="returnTo"/);

  const statusRouteSrc = read("src/app/api/admin/healthcare/appointments/[appointmentId]/status/route.ts");
  assert.match(statusRouteSrc, /rawReturnTo\.startsWith\("\/admin\/healthcare\/appointments"\)/);
  assert.match(statusRouteSrc, /checkedInAt: current\.checkedInAt \?\? now/);
  assert.match(statusRouteSrc, /consultationStartedAt: current\.consultationStartedAt \?\? now/);
  assert.match(statusRouteSrc, /readOnlineConsultationChannel/);
  assert.match(statusRouteSrc, /required: true, channel: consultationChannel/);

  const statusActions = read("src/components/appointments/appointment-status-actions.tsx");
  assert.match(statusActions, /OnlineConfirmModal/);
  assert.match(statusActions, /Confirm online consultation/);
  assert.match(statusActions, /Cancel appointment/);
  assert.match(statusActions, /name="meetingUrl"/);
  assert.match(statusActions, /name="cancellationReason"/);

  const onlineConfirmModal = read("src/components/appointments/online-confirm-modal.tsx");
  assert.match(onlineConfirmModal, /Confirm & activate video room/);
  assert.match(onlineConfirmModal, /value: "IN_APP"/);
  assert.match(onlineConfirmModal, /value: "ZOOM"/);
  assert.match(onlineConfirmModal, /value: "GOOGLE_MEET"/);
  assert.match(onlineConfirmModal, /value: "WHATSAPP"/);
  assert.match(onlineConfirmModal, /value: "OTHER"/);
  assert.match(onlineConfirmModal, /name="consultationChannel"/);
  assert.match(onlineConfirmModal, /name="meetingUrl"/);
  assert.match(appointmentsWorkspace, /OnlineConfirmModal/);

  const detailPage = read("src/app/admin/healthcare/appointments/[appointmentId]/page.tsx");
  assert.match(detailPage, /AppointmentStatusActions/);
  assert.doesNotMatch(detailPage, /title="Online meeting link \(Zoom \/ Google Meet\)"/);
  assert.doesNotMatch(detailPage, />New date</);
  assert.doesNotMatch(detailPage, />Check date</);

  const bookingForm = read("src/components/appointments/booking-mode-form.tsx");
  assert.match(bookingForm, /"use client"/);
  assert.match(bookingForm, /consultationMode/);
  assert.match(bookingForm, /OFFLINE/);
  assert.match(bookingForm, /ONLINE/);
  assert.match(bookingForm, /SlotPicker/);
});
