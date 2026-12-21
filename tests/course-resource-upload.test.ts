import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildResourceContentDisposition,
  canInlinePreviewResourceMime,
  COURSE_RESOURCE_MAX_BYTES,
  courseResourceDownloadUrl,
  courseResourceMediaKey,
  CourseResourceError,
  detectResourceFileType,
  isUploadedCourseResourceUrl,
  sanitizeResourceFileName,
  validateCourseResourceForm,
  validateExternalResourceUrl,
  validateUploadedResourceFile,
} from "../src/lib/learning/resources";

const read = (filePath: string) => readFileSync(filePath, "utf8");

function makePdfFile(name = "nutrition-guide.pdf", type = "application/pdf"): File {
  const bytes = new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");
  return new File([bytes], name, { type });
}

test("validateUploadedResourceFile accepts valid PDF, PNG, JPEG, WEBP, DOCX, and text/CSV payloads", async () => {
  const pdf = await validateUploadedResourceFile(makePdfFile("My Course Guide (2026)!.pdf"));
  assert.ok(pdf);
  assert.equal(pdf.mimeType, "application/pdf");
  assert.equal(pdf.fileType, "PDF");
  assert.equal(pdf.fileName, "My_Course_Guide_2026_.pdf");
  assert.match(pdf.sha256, /^[0-9a-f]{64}$/);
  assert.ok(pdf.fileSize > 10);

  // Fallback MIME resolution for octet-stream or missing MIME with .pdf extension
  const fallbackPdf = await validateUploadedResourceFile(makePdfFile("guide.pdf", "application/octet-stream"));
  assert.ok(fallbackPdf);
  assert.equal(fallbackPdf.mimeType, "application/pdf");
  assert.equal(fallbackPdf.fileType, "PDF");

  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  const png = await validateUploadedResourceFile(new File([pngBytes], "chart.png", { type: "image/png" }));
  assert.equal(png?.fileType, "PNG");

  const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const jpg = await validateUploadedResourceFile(new File([jpgBytes], "slide.jpg", { type: "image/jpeg" }));
  assert.equal(jpg?.fileType, "JPG");

  const webpBytes = new TextEncoder().encode("RIFF\x10\x00\x00\x00WEBP");
  const webp = await validateUploadedResourceFile(new File([webpBytes], "diagram.webp", { type: "image/webp" }));
  assert.equal(webp?.fileType, "WEBP");

  const docxBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  const docx = await validateUploadedResourceFile(
    new File([docxBytes], "workbook.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
  );
  assert.equal(docx?.fileType, "DOCX");

  const csv = await validateUploadedResourceFile(new File(["day,meal\n1,oats\n"], "plan.csv", { type: "text/csv" }));
  assert.equal(csv?.fileType, "CSV");
});

test("validateUploadedResourceFile rejects spoofed magic bytes, SVG/HTML, empty files, and >10MB payloads", async () => {
  const spoofedPdf = new File([new TextEncoder().encode("<html><script>alert(1)</script></html>")], "fake.pdf", {
    type: "application/pdf",
  });
  await assert.rejects(() => validateUploadedResourceFile(spoofedPdf), CourseResourceError);

  const svgFile = new File(["<svg onload='alert(1)'></svg>"], "icon.svg", { type: "image/svg+xml" });
  await assert.rejects(() => validateUploadedResourceFile(svgFile), CourseResourceError);

  const htmlFile = new File(["<html><body>hi</body></html>"], "page.html", { type: "text/html" });
  await assert.rejects(() => validateUploadedResourceFile(htmlFile), CourseResourceError);

  const emptyNamedFile = new File([], "empty.pdf", { type: "application/pdf" });
  await assert.rejects(() => validateUploadedResourceFile(emptyNamedFile), CourseResourceError);

  const binaryTextFile = new File([new Uint8Array([0x41, 0x00, 0x42])], "bad.txt", { type: "text/plain" });
  await assert.rejects(() => validateUploadedResourceFile(binaryTextFile), CourseResourceError);

  const oversized = new File([new Uint8Array(COURSE_RESOURCE_MAX_BYTES + 1)], "huge.pdf", {
    type: "application/pdf",
  });
  await assert.rejects(() => validateUploadedResourceFile(oversized), CourseResourceError);

  // Browser unselected empty file input (empty name + 0 bytes) safely returns null
  const unselected = new File([], "", { type: "application/octet-stream" });
  assert.equal(await validateUploadedResourceFile(unselected), null);
});

test("validateExternalResourceUrl accepts https links and blocks http, javascript, data, and relative URLs", () => {
  const valid = validateExternalResourceUrl("  https://cdn.example.org/files/meal-plan.pdf?v=1 ");
  assert.equal(valid.url, "https://cdn.example.org/files/meal-plan.pdf?v=1");
  assert.equal(valid.fileType, "PDF");

  const genericLink = validateExternalResourceUrl("https://holylife.example.com/workbook");
  assert.equal(genericLink.fileType, "LINK");

  assert.throws(() => validateExternalResourceUrl("http://example.com/guide.pdf"), CourseResourceError);
  assert.throws(() => validateExternalResourceUrl("javascript:alert(1)"), CourseResourceError);
  assert.throws(() => validateExternalResourceUrl("data:text/html,<script>alert(1)</script>"), CourseResourceError);
  assert.throws(() => validateExternalResourceUrl("/relative/guide.pdf"), CourseResourceError);
});

test("validateCourseResourceForm enforces title bounds, position bounds, and file-vs-link mutual exclusivity", async () => {
  const uploadForm = new FormData();
  uploadForm.set("title", "Week 1 PDF Guide");
  uploadForm.set("position", "2");
  uploadForm.set("isDownloadable", "false");
  uploadForm.set("resourceFile", makePdfFile());
  const parsedUpload = await validateCourseResourceForm(uploadForm);
  assert.equal(parsedUpload.kind, "upload");
  assert.equal(parsedUpload.position, 2);
  assert.equal(parsedUpload.isDownloadable, false);

  const linkForm = new FormData();
  linkForm.set("title", "External Handbook");
  linkForm.set("resourceUrl", "https://example.org/handbook.docx");
  const parsedLink = await validateCourseResourceForm(linkForm, 5);
  assert.equal(parsedLink.kind, "link");
  assert.equal(parsedLink.position, 5);
  assert.equal(parsedLink.fileType, "DOCX");

  // Both file + URL rejected
  const bothForm = new FormData();
  bothForm.set("title", "Conflict");
  bothForm.set("resourceFile", makePdfFile());
  bothForm.set("resourceUrl", "https://example.org/handbook.pdf");
  await assert.rejects(() => validateCourseResourceForm(bothForm), CourseResourceError);

  // Neither file nor URL rejected
  const neitherForm = new FormData();
  neitherForm.set("title", "Missing source");
  await assert.rejects(() => validateCourseResourceForm(neitherForm), CourseResourceError);

  // Short title rejected
  const shortTitle = new FormData();
  shortTitle.set("title", "A");
  shortTitle.set("resourceUrl", "https://example.org/a.pdf");
  await assert.rejects(() => validateCourseResourceForm(shortTitle), CourseResourceError);
});

test("resource naming, content-disposition, and URL helpers sanitize paths safely", () => {
  assert.equal(sanitizeResourceFileName("../../etc/passwd\r\n.pdf"), "passwd_.pdf");
  assert.equal(sanitizeResourceFileName("..."), "course-resource");
  assert.equal(
    buildResourceContentDisposition('report "final"\r\n.pdf', "attachment"),
    'attachment; filename="report_final_.pdf"; filename*=UTF-8\'\'report_final_.pdf',
  );
  assert.equal(canInlinePreviewResourceMime("application/pdf"), true);
  assert.equal(canInlinePreviewResourceMime("application/zip"), false);
  assert.equal(courseResourceMediaKey("res123"), "course-resource-res123");
  assert.equal(courseResourceDownloadUrl("res123"), "/api/learning/resources/res123");
  assert.equal(isUploadedCourseResourceUrl("/api/learning/resources/res123"), true);
  assert.equal(isUploadedCourseResourceUrl("https://example.com/doc.pdf"), false);
  assert.equal(detectResourceFileType({ fileName: "sheet.xlsx" }), "XLSX");
});

test("course resource API routes enforce RBAC, CSRF origin, private storage, and enrollment payment gating", () => {
  const createRoute = read("src/app/api/admin/learning/resources/route.ts");
  assert.match(createRoute, /assertSameOrigin\(request\)/);
  assert.match(createRoute, /learning\.courses\.lesson\.manage/);
  assert.match(createRoute, /module:\s*\{\s*courseId\s*\}/);
  assert.match(createRoute, /isPublic:\s*false/);
  assert.match(createRoute, /writeAuditLog\(/);
  assert.match(createRoute, /targetType:\s*"CourseResource"/);

  const deleteRoute = read("src/app/api/admin/learning/resources/[resourceId]/route.ts");
  assert.match(deleteRoute, /assertSameOrigin\(request\)/);
  assert.match(deleteRoute, /learning\.courses\.lesson\.manage/);
  assert.match(deleteRoute, /storedMediaAsset\.deleteMany/);
  assert.match(deleteRoute, /writeAuditLog\(/);
  assert.match(deleteRoute, /action:\s*"DELETE"/);

  const downloadRoute = read("src/app/api/learning/resources/[resourceId]/route.ts");
  assert.match(downloadRoute, /status:\s*401/);
  assert.match(downloadRoute, /listAccessibleCourseIdsForUser/);
  assert.match(downloadRoute, /learning\.courses\.lesson\.manage/);
  assert.match(downloadRoute, /Cache-Control":\s*"private, no-store"/);
  assert.match(downloadRoute, /X-Content-Type-Options":\s*"nosniff"/);
});

test("admin content workspace and learner player surface PDF resource upload and download links", () => {
  const adminContent = read("src/app/admin/learning/courses/content/page.tsx");
  assert.match(adminContent, /PDF & downloadable resources/);
  assert.match(adminContent, /action="\/api\/admin\/learning\/resources"/);
  assert.match(adminContent, /encType="multipart\/form-data"/);
  assert.match(adminContent, /name="resourceFile"/);
  assert.match(adminContent, /name="resourceUrl"/);
  assert.match(adminContent, /\/api\/admin\/learning\/resources\/\$\{resource\.id\}/);

  const learnerPlayer = read("src/app/courses/[slug]/learn/[lessonId]/page.tsx");
  assert.match(learnerPlayer, /lesson\.resources\.map/);
  assert.match(learnerPlayer, /resource\.fileType/);
});
