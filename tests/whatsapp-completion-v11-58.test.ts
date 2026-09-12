import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  buildWhatsAppClickToChatUrl,
  normalizeWhatsAppPhone,
  QUICK_WHATSAPP_TEMPLATE_CODES,
  renderQuickWhatsAppMessage,
} from "../src/lib/messaging/whatsapp";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("V11.58 normalizes Bangladesh and E.164 WhatsApp numbers safely", () => {
  assert.equal(normalizeWhatsAppPhone("01712-345678"), "8801712345678");
  assert.equal(normalizeWhatsAppPhone("+880 1712 345678"), "8801712345678");
  assert.equal(normalizeWhatsAppPhone("8801712345678"), "8801712345678");
  assert.equal(normalizeWhatsAppPhone("+1 (415) 555-0100"), "14155550100");
  assert.equal(normalizeWhatsAppPhone("abc"), null);
});

test("V11.58 builds prefilled click-to-chat URLs without exposing query construction to pages", () => {
  const message = renderQuickWhatsAppMessage("PATIENT", { name: "Rahim", patientCode: "PT-100" });
  const url = buildWhatsAppClickToChatUrl("01712345678", message);
  assert.equal(url.hostname, "wa.me");
  assert.equal(url.pathname, "/8801712345678");
  assert.match(url.searchParams.get("text") ?? "", /Rahim/);
  assert.match(url.searchParams.get("text") ?? "", /PT-100/);
});

test("V11.58 defines managed quick-template codes for all contracted module contexts", () => {
  assert.deepEqual(Object.keys(QUICK_WHATSAPP_TEMPLATE_CODES), [
    "PATIENT",
    "APPOINTMENT",
    "PRESCRIPTION",
    "ORDER",
    "PROGRAM",
  ]);
  for (const code of Object.values(QUICK_WHATSAPP_TEMPLATE_CODES)) assert.match(code, /^WA_[A-Z_]+_QUICK$/);
});

test("V11.58 quick-message route enforces origin, RBAC, data scope and audit logging", () => {
  const route = read("src/app/api/admin/messages/whatsapp/quick/route.ts");
  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /getCurrentSession\(\)/);
  assert.match(route, /clinicalPatientAccessWhere\(session\.user\)/);
  assert.match(route, /appointmentAccessWhere\(session\.user\)/);
  assert.match(route, /prescriptionAccessWhere\(session\.user\)/);
  assert.match(route, /commerceOrderAccessWhere\(session\.user\)/);
  assert.match(route, /wellnessProgramAccessWhere\(session\.user\)/);
  assert.match(route, /whatsapp_click_to_chat/);
  assert.match(route, /NextResponse\.redirect\(url, 303\)/);
});

test("V11.58 adds quick WhatsApp actions to patient, appointment, prescription, order and program workspaces", () => {
  const pages = [
    ["src/app/admin/healthcare/patients/[patientId]/page.tsx", 'contextType="PATIENT"'],
    ["src/app/admin/healthcare/appointments/[appointmentId]/page.tsx", 'contextType="APPOINTMENT"'],
    ["src/app/admin/healthcare/prescriptions/[prescriptionId]/page.tsx", 'contextType="PRESCRIPTION"'],
    ["src/app/admin/commerce/orders/[orderId]/page.tsx", 'contextType="ORDER"'],
    ["src/app/admin/healthcare/programs/[programId]/participants/[enrollmentId]/page.tsx", 'contextType="PROGRAM"'],
  ] as const;
  for (const [path, marker] of pages) {
    const page = read(path);
    assert.match(page, /WhatsAppQuickButton/);
    assert.ok(page.includes(marker), `${path} is missing ${marker}`);
  }
});

test("V11.58 quick button uses same-origin POST and opens WhatsApp in a new tab", () => {
  const component = read("src/components/messaging/whatsapp-quick-button.tsx");
  assert.match(component, /action="\/api\/admin\/messages\/whatsapp\/quick"/);
  assert.match(component, /method="post"/);
  assert.match(component, /target="_blank"/);
  assert.match(component, /contextType/);
  assert.match(component, /returnTo/);
});

test("V11.58 completes basic WhatsApp template management with editable active templates", () => {
  const page = read("src/app/admin/messages/page.tsx");
  const route = read("src/app/api/admin/messages/templates/[templateId]/route.ts");
  assert.match(page, /WhatsApp quick templates/);
  assert.match(page, /QUICK_WHATSAPP_TEMPLATE_GUIDE/);
  assert.match(page, /Save template/);
  assert.match(route, /system\.messaging\.template\.manage/);
  assert.match(route, /messagingTemplate\.update/);
  assert.match(route, /status: statusRaw as MessagingTemplateStatus/);
});

test("V11.58 preserves provider-ready WhatsApp automation from V11.57", () => {
  const dispatcher = read("src/lib/messaging/dispatcher.ts");
  const service = read("src/lib/messaging/service.ts");
  assert.match(dispatcher, /x-holy-life-signature/);
  assert.match(dispatcher, /channel: delivery\.channel/);
  assert.match(service, /if \(channel === "WHATSAPP"\) return user\.phone && user\.phoneVerifiedAt \? user\.phone : null/);
  assert.match(service, /whatsappEnabled/);
});
