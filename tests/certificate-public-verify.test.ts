import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  isValidCertificateCodeFormat,
  normalizeCertificateCode,
} from "../src/lib/learning/code";

const read = (filePath: string) => fs.readFileSync(filePath, "utf8");

test("normalizeCertificateCode and isValidCertificateCodeFormat validate safely", () => {
  assert.equal(normalizeCertificateCode("  hlc-20261219-dfc7cbff  "), "HLC-20261219-DFC7CBFF");
  assert.equal(normalizeCertificateCode('"hlc-20261219-dfc7cbff"'), "HLC-20261219-DFC7CBFF");
  assert.equal(normalizeCertificateCode("HLC- 20261219 -DFC7CBFF"), "HLC-20261219-DFC7CBFF");

  assert.equal(isValidCertificateCodeFormat("HLC-20261219-DFC7CBFF"), true);
  assert.equal(isValidCertificateCodeFormat("hlc-20261219-dfc7cbff"), true);
  assert.equal(isValidCertificateCodeFormat(""), false);
  assert.equal(isValidCertificateCodeFormat("abc"), false);
  assert.equal(isValidCertificateCodeFormat("<script>alert(1)</script>"), false);
  assert.equal(isValidCertificateCodeFormat("HLC-20261219-DFC7CBFF'; DROP TABLE"), false);
});

test("verifyPublicCertificateByCode exposes strictly non-PII fields", () => {
  const certLib = read("src/lib/learning/certificate.ts");
  assert.match(certLib, /export async function verifyPublicCertificateByCode/);
  const fnSlice = certLib.slice(certLib.indexOf("export async function verifyPublicCertificateByCode"));
  assert.match(fnSlice, /user:\s*\{\s*select:\s*\{\s*name:\s*true\s*\}\s*\}/);
  assert.doesNotMatch(fnSlice, /\bemail\b/);
  assert.doesNotMatch(fnSlice, /\bphone\b/);
  assert.doesNotMatch(fnSlice, /passwordHash/);
});

test("public certificate verification APIs enforce no-store, nosniff, and REVOKED blocking", () => {
  const jsonApi = read("src/app/api/learning/certificates/verify/route.ts");
  assert.match(jsonApi, /verifyPublicCertificateByCode/);
  assert.match(jsonApi, /no-store/);
  assert.match(jsonApi, /nosniff/);
  assert.match(jsonApi, /status:\s*400/);
  assert.match(jsonApi, /status:\s*404/);

  const pdfApi = read("src/app/api/learning/certificates/verify/[code]/pdf/route.ts");
  assert.match(pdfApi, /verifyPublicCertificateByCode/);
  assert.match(pdfApi, /status === "REVOKED"/);
  assert.match(pdfApi, /status:\s*403/);
  assert.match(pdfApi, /"application\/pdf"/);
  assert.match(pdfApi, /no-store/);
  assert.match(pdfApi, /nosniff/);
});

test("public verification pages render inside PublicShell and are linked from site & dashboards", () => {
  const indexPage = read("src/app/verify-certificate/page.tsx");
  assert.match(indexPage, /PublicShell/);
  assert.match(indexPage, /CertificateVerifier/);

  const codePage = read("src/app/verify-certificate/[code]/page.tsx");
  assert.match(codePage, /PublicShell/);
  assert.match(codePage, /CertificateVerifier/);

  const publicShell = read("src/components/layout/public-shell.tsx");
  assert.match(publicShell, /href="\/verify-certificate"/);

  const coursesPage = read("src/app/courses/page.tsx");
  assert.match(coursesPage, /href="\/verify-certificate"/);

  const verifier = read("src/components/learning/certificate-verifier.tsx");
  assert.match(verifier, /\/api\/learning\/certificates\/verify\?code=/);
  assert.match(verifier, /CertificateVisualPreview/);
  assert.match(verifier, /Download PDF/);
  assert.match(verifier, /CERTIFICATE/);
});
