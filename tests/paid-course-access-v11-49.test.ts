import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("V11.49 defines one verified-payment gate for paid course content while free courses remain open after enrollment", () => {
  const access = read("src/lib/learning/access.ts");
  assert.match(access, /courseRequiresVerifiedPayment/);
  assert.match(access, /domain: "LEARNING"/);
  assert.match(access, /referenceType: "CourseEnrollment"/);
  assert.match(access, /account\.status === "PAID"/);
  assert.match(access, /outstanding <= 0/);
  assert.match(access, /requiresPayment: false/);
  assert.match(access, /getCourseEnrollmentPaymentAccessMap/);
  assert.match(access, /status: "FREE"/);
});

test("V11.49 blocks lesson, quiz, progress and resource access until paid-course payment is verified", () => {
  const lesson = read("src/app/courses/[slug]/learn/[lessonId]/page.tsx");
  const quizPage = read("src/app/courses/[slug]/quiz/[quizId]/page.tsx");
  const quizSubmit = read("src/app/api/learning/quizzes/[quizId]/submit/route.ts");
  const service = read("src/lib/learning/service.ts");
  const resources = read("src/app/dashboard/learning/resources/page.tsx");
  for (const source of [lesson, quizPage, quizSubmit, service]) {
    assert.match(source, /getCourseEnrollmentPaymentAccess/);
    assert.match(source, /access\.allowed/);
  }
  assert.match(resources, /listAccessibleCourseIdsForUser/);
  assert.match(resources, /Paid course resources unlock after verified payment/);
});

test("V11.49 keeps course discovery and enrollment available but replaces paid-course Continue actions with payment completion", () => {
  const detail = read("src/app/courses/[slug]/page.tsx");
  const studentList = read("src/components/learning/student-course-list.tsx");
  assert.match(detail, /paymentAccess\?\.allowed/);
  assert.match(detail, /Complete payment/);
  assert.match(detail, /Set up payment/);
  assert.match(studentList, /item\.paymentAccess\.allowed/);
  assert.match(studentList, /Complete payment/);
  assert.match(studentList, /Set up payment/);
  assert.match(studentList, /Verified payment is required before paid course lessons, quizzes and resources unlock/);
});

test("V11.49 reconciles learning payment accounts for both self-service and admin-created paid enrollments", () => {
  const memberEnroll = read("src/app/api/learning/enroll/route.ts");
  const adminEnroll = read("src/app/api/admin/learning/enrollments/route.ts");
  for (const source of [memberEnroll, adminEnroll]) {
    assert.match(source, /reconcilePaymentAccountForReference/);
    assert.match(source, /referenceType:\s*"CourseEnrollment"/);
  }
  assert.match(memberEnroll, /Complete payment to unlock course content/);
});

test("V11.49 gives legacy paid enrollments a safe self-service payment-account preparation path", () => {
  const prepare = read("src/app/api/learning/payments/prepare/route.ts");
  assert.match(prepare, /assertSameOrigin/);
  assert.match(prepare, /userId: session\.user\.id/);
  assert.match(prepare, /reconcilePaymentAccountForReference/);
  assert.match(prepare, /referenceType: "CourseEnrollment"/);
  assert.match(prepare, /Course payment is ready\. Complete payment to unlock course content/);
});

test("V11.49 prevents unpaid paid-course certificates and reviews from bypassing the content gate", () => {
  const service = read("src/lib/learning/service.ts");
  const review = read("src/app/api/learning/reviews/route.ts");
  assert.match(service, /Verified payment is required before a paid course certificate can be issued/);
  assert.match(review, /Verified payment is required before reviewing this paid course/);
});

test("V11.49 changes no Prisma schema or payment-domain contract", () => {
  const schema = read("prisma/schema.prisma");
  assert.match(schema, /enum PaymentDomain \{[\s\S]*HEALTHCARE[\s\S]*COMMERCE[\s\S]*LEARNING[\s\S]*\}/);
  assert.doesNotMatch(schema, /paymentAccess/);
  assert.doesNotMatch(schema, /coursePaymentStatus/);
});
