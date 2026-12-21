import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { evaluateCertificateEligibility } from "../src/lib/learning/certificate";
import { buildCourseCertificatePdf } from "../src/lib/learning/certificate-pdf";

const read = (filePath: string) => fs.readFileSync(filePath, "utf8");

test("evaluateCertificateEligibility unlocks certificate only when all 6 gates pass", () => {
  const base = {
    certificateEnabled: true,
    courseFinished: true,
    paymentVerified: true,
    completedLessons: 5,
    totalLessons: 5,
    passedQuizzes: 2,
    totalQuizzes: 2,
    passedAssignments: 1,
    totalAssignments: 1,
    certificateCode: "HLC-20261219-ABCDEF12",
    certificateStatus: "ISSUED",
  };

  // All pass -> eligible
  const ok = evaluateCertificateEligibility(base);
  assert.equal(ok.eligible, true);
  assert.equal(ok.primaryBlocker, null);

  // Blocked while admin has NOT marked course finished
  const notFinished = evaluateCertificateEligibility({ ...base, courseFinished: false });
  assert.equal(notFinished.eligible, false);
  assert.match(notFinished.primaryBlocker ?? "", /finished/i);

  // Blocked when certificates disabled
  const disabled = evaluateCertificateEligibility({ ...base, certificateEnabled: false });
  assert.equal(disabled.eligible, false);
  assert.match(disabled.primaryBlocker ?? "", /disabled/i);

  // Blocked when payment not verified
  const unpaid = evaluateCertificateEligibility({ ...base, paymentVerified: false });
  assert.equal(unpaid.eligible, false);
  assert.match(unpaid.primaryBlocker ?? "", /payment/i);

  // Blocked when lessons incomplete
  const lessonsLeft = evaluateCertificateEligibility({ ...base, completedLessons: 4 });
  assert.equal(lessonsLeft.eligible, false);
  assert.match(lessonsLeft.primaryBlocker ?? "", /videos and lessons/i);

  // Blocked when quiz not passed
  const quizLeft = evaluateCertificateEligibility({ ...base, passedQuizzes: 1 });
  assert.equal(quizLeft.eligible, false);
  assert.match(quizLeft.primaryBlocker ?? "", /quizzes/i);

  // Blocked when required assignment not passed
  const taskLeft = evaluateCertificateEligibility({ ...base, passedAssignments: 0 });
  assert.equal(taskLeft.eligible, false);
  assert.match(taskLeft.primaryBlocker ?? "", /required assignments/i);

  // Blocked when revoked
  const revoked = evaluateCertificateEligibility({ ...base, certificateStatus: "REVOKED" });
  assert.equal(revoked.eligible, false);
  assert.match(revoked.primaryBlocker ?? "", /revoked/i);
});

test("buildCourseCertificatePdf produces valid landscape A4 PDF for English and Bangla titles", () => {
  const enPdf = buildCourseCertificatePdf({
    certificateCode: "HLC-20261219-1234ABCD",
    studentName: "Demo Member",
    courseTitle: "Daily WarmUP Advance",
    instructorName: "Dr. Sadia Rahman",
    instructorTitle: "Lead Clinical Specialist, Holy Life",
    learningOutcomes: ["Dynamic mobility", "Joint recovery", "Posture control"],
    issuedAt: new Date("2026-12-19T09:00:00.000Z"),
    totalLessons: 3,
    passedQuizzes: 1,
    totalQuizzes: 1,
    passedAssignments: 0,
    totalAssignments: 0,
  });
  const enText = Buffer.from(enPdf).toString("latin1");
  assert.ok(enText.startsWith("%PDF-1.4"));
  assert.ok(enText.trimEnd().endsWith("%%EOF"));
  assert.match(enText, /MediaBox \[0 0 842 595\]/);
  assert.match(enText, /CERTIFICATE/);
  assert.match(enText, /OF COMPLETION WITH EXCELLENCE/);
  assert.match(enText, /You did it, and we are proud of you!/);
  assert.match(enText, /Demo Member/);
  assert.match(enText, /Daily WarmUP Advance/);
  assert.match(enText, /HLC-20261219-1234ABCD/);
  assert.match(enText, /\/Subtype \/Image/);
  assert.match(enText, /\/SMask/);

  // Bangla course title embeds NotoSansBengali CIDFont cleanly without ??? fallback
  const bnPdf = buildCourseCertificatePdf({
    certificateCode: "HLC-20261219-BN001122",
    studentName: "রাহিম আহমেদ",
    courseTitle: "সুস্থ জীবন ও ব্যায়াম কোর্স",
    instructorName: "Dr. Kawsar Ahmed",
    issuedAt: new Date("2026-12-19T09:00:00.000Z"),
    totalLessons: 6,
    passedQuizzes: 2,
    totalQuizzes: 2,
    passedAssignments: 1,
    totalAssignments: 1,
  });
  const bnText = Buffer.from(bnPdf).toString("latin1");
  assert.ok(bnText.startsWith("%PDF-1.4"));
  assert.ok(bnText.trimEnd().endsWith("%%EOF"));
  assert.match(bnText, /CIDFontType2/);
  assert.match(bnText, /ToUnicode/);
  assert.doesNotMatch(bnText, /\?\?\?/);
});

test("course finish API, download API, admin UI, and learner UI enforce security and gating contracts", () => {
  const courseRoute = read("src/app/api/admin/learning/courses/[courseId]/route.ts");
  assert.match(courseRoute, /intent === "finish"/);
  assert.match(courseRoute, /assertSameOrigin\(request\)/);
  assert.match(courseRoute, /learning\.courses\.course\.publish/);
  assert.match(courseRoute, /writeAuditLog\(/);
  assert.match(courseRoute, /isFinished/);

  const downloadRoute = read("src/app/api/learning/certificates/[enrollmentId]/download/route.ts");
  assert.match(downloadRoute, /status:\s*401/);
  assert.match(downloadRoute, /status:\s*403/);
  assert.match(downloadRoute, /enrollment\.userId === session\.user\.id/);
  assert.match(downloadRoute, /learning\.certificates\.certificate\.issue/);
  assert.match(downloadRoute, /getEnrollmentCertificateEligibility/);
  assert.match(downloadRoute, /"application\/pdf"/);
  assert.match(downloadRoute, /"private, no-store"/);
  assert.match(downloadRoute, /"nosniff"/);
  assert.match(downloadRoute, /writeAuditLog\(/);

  const courseAdmin = read("src/app/admin/learning/courses/[courseId]/page.tsx");
  assert.match(courseAdmin, /Mark course finished/);
  assert.match(courseAdmin, /Reopen course/);
  assert.match(courseAdmin, /value="finish"/);

  const contentAdmin = read("src/app/admin/learning/courses/content/page.tsx");
  assert.match(contentAdmin, /Mark course finished/);
  assert.match(contentAdmin, /value="finish"/);

  const certPage = read("src/app/dashboard/learning/certificates/page.tsx");
  assert.match(certPage, /Download PDF/);
  assert.match(certPage, /Requirements checklist/);
  assert.match(certPage, /\/api\/learning\/certificates\//);

  const shell = read("src/components/learning/course-classroom-shell.tsx");
  assert.match(shell, /Certificate checklist/);
  assert.match(shell, /Download Certificate \(PDF\)/);
});
