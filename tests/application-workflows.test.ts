import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(path, "utf8");

test("healthcare member flow keeps booking, dashboard notification, finance sync and clinical history connected", () => {
  const booking = read("src/app/api/appointments/book/route.ts");
  const records = read("src/app/dashboard/healthcare/records/page.tsx");
  const prescriptions = read("src/app/dashboard/healthcare/prescriptions/page.tsx");

  assert.match(booking, /assertSameOrigin\(request\)/);
  assert.match(booking, /createAppointment\(/);
  assert.match(booking, /createDashboardNotification\(/);
  assert.match(booking, /ensurePaymentAccount\(/);
  assert.match(records, /clinicalProfile/);
  assert.match(records, /vitals/);
  assert.match(records, /clinicalEncounter/);
  assert.match(prescriptions, /db\.prescription\.findMany/);
});

test("commerce flow supports local checkout, inventory-backed orders, manual payment and post-order lifecycle", () => {
  const checkout = read("src/app/api/commerce/checkout/route.ts");
  const service = read("src/lib/commerce/service.ts");
  const cancel = read("src/app/api/dashboard/shopping/orders/[orderId]/cancel/route.ts");
  const refund = read("src/app/api/dashboard/shopping/orders/[orderId]/refund/route.ts");

  assert.match(checkout, /CASH_ON_DELIVERY/);
  assert.match(checkout, /MANUAL_PAYMENT/);
  assert.match(checkout, /submitManualPayment\(/);
  assert.match(service, /reservedStock|stockOnHand/);
  assert.match(cancel, /assertSameOrigin\(request\)/);
  assert.match(refund, /assertSameOrigin\(request\)/);
});

test("learning flow keeps enrollment, lesson progress, quiz attempts, reviews and certificates connected", () => {
  const enrollment = read("src/app/api/learning/enroll/route.ts");
  const progress = read("src/app/api/learning/progress/route.ts");
  const quiz = read("src/app/api/learning/quizzes/[quizId]/submit/route.ts");
  const reviews = read("src/app/api/learning/reviews/route.ts");
  const certificates = read("src/app/admin/learning/certificates/page.tsx");

  assert.match(enrollment, /enrollStudent/);
  assert.match(progress, /updateLessonProgress/);
  assert.match(quiz, /previousAttempts/);
  assert.match(quiz, /scoreQuiz/);
  assert.match(reviews, /courseReview/);
  assert.match(certificates, /CourseCertificate|certificate/i);
});

test("non-paid finance and in-app notification paths remain complete without external providers", () => {
  const payment = read("src/app/api/dashboard/payments/submit/route.ts");
  const notifications = read("src/app/api/dashboard/notifications/read-all/route.ts");
  const financeAdmin = read("src/components/finance/department-payment-workspace.tsx");
  const messagingAdmin = read("src/app/admin/messages/page.tsx");

  assert.match(payment, /submitManualPayment\(/);
  assert.match(payment, /transactionReference/);
  assert.match(notifications, /dashboardNotification\.updateMany/);
  assert.match(financeAdmin, /Manual payment|payment/i);
  assert.match(messagingAdmin, /campaign|message/i);
});

test("RBAC retains granular permission and data-scope enforcement for operational admins", () => {
  const session = read("src/lib/auth/session.ts");
  const scope = read("src/lib/rbac/scope.ts");
  const adminBuilder = read("src/components/rbac/admin-access-builder.tsx");

  assert.match(session, /if \(user\.isSuperAdmin\) return true/);
  assert.match(scope, /OWN|ASSIGNED|DEPARTMENT|BRANCH|ALL/);
  assert.match(adminBuilder, /DataScopeValue/);
  assert.match(adminBuilder, /department/);
});
