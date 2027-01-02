import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildPrescriptionPdf } from "../src/lib/clinical/prescription-pdf";
import {
  PRESCRIPTION_TEMPLATES,
  getPrescriptionTemplateMeta,
  normalizePrescriptionTemplate,
} from "../src/lib/clinical/prescription-templates";

const read = (filePath: string) => readFileSync(filePath, "utf8");

test("prescription template registry defines 3 distinct structural templates and normalizes safely", () => {
  assert.deepEqual(
    PRESCRIPTION_TEMPLATES.map((t) => t.key),
    ["CLASSIC_GREEN", "CLINICAL_BLUE", "COMPACT_CLINIC"],
  );
  assert.equal(normalizePrescriptionTemplate("clinical_blue"), "CLINICAL_BLUE");
  assert.equal(normalizePrescriptionTemplate("MINIMAL_EXECUTIVE"), "CLASSIC_GREEN");
  assert.equal(normalizePrescriptionTemplate("compact_clinic"), "COMPACT_CLINIC");
  assert.equal(normalizePrescriptionTemplate("UNKNOWN_STYLE"), "CLASSIC_GREEN");
  assert.equal(normalizePrescriptionTemplate(null), "CLASSIC_GREEN");
  assert.equal(getPrescriptionTemplateMeta("CLINICAL_BLUE").primaryHex, "#0a2540");
  assert.equal(getPrescriptionTemplateMeta("COMPACT_CLINIC").primaryHex, "#0f3d47");
});

test("buildPrescriptionPdf generates valid structurally distinct PDFs for all 3 templates with Bengali fonts", () => {
  const baseData = {
    code: "HLP-RX-20261229-TPL4",
    version: 1,
    status: "SIGNED",
    diagnosis: "Hypertension",
    notes: "BP: 130/80",
    advice: "নিয়মিত হাঁটুন এবং লবণ কম খান",
    lifestyleAdvice: null,
    dietAdvice: null,
    exerciseAdvice: null,
    investigationAdvice: "CBC\nLipid Profile",
    followUpDate: new Date("2027-01-12T00:00:00Z"),
    signedAt: new Date("2026-12-29T06:00:00Z"),
    patient: {
      name: "Rahim Ahmed",
      patientCode: "HLP-TEST-01",
      phone: "01700000000",
    },
    doctor: {
      code: "DOC-0004",
      name: "Dr. Sadia Rahman",
      nameBn: "ডা. সাদিয়া রহমান",
      specialization: "Medicine",
      qualifications: "MBBS, FCPS",
    },
    appointment: {
      code: "HL-TEST-1",
      appointmentDate: new Date("2026-12-29T00:00:00Z"),
      clinicalEncounter: { symptoms: "Headache" },
    },
    items: [
      {
        medicineName: "Napa",
        genericName: "Paracetamol",
        strength: "500 mg",
        dose: "1 tablet",
        route: "Oral",
        frequency: "1+0+1",
        duration: "5 days",
        quantity: "10 pcs",
        instructions: "After meal",
      },
    ],
    signedBy: { name: "Dr. Sadia Rahman" },
  };

  const classic = Buffer.from(
    buildPrescriptionPdf({ ...baseData, templateKey: "CLASSIC_GREEN" }),
  ).toString("latin1");
  const blue = Buffer.from(
    buildPrescriptionPdf({ ...baseData, templateKey: "CLINICAL_BLUE" }),
  ).toString("latin1");
  const grid = Buffer.from(
    buildPrescriptionPdf({ ...baseData, templateKey: "COMPACT_CLINIC" }),
  ).toString("latin1");

  for (const latin1 of [classic, blue, grid]) {
    assert.ok(latin1.startsWith("%PDF-1.4\n%HL53\n"));
    assert.ok(latin1.endsWith("%%EOF\n"));
    assert.match(latin1, /\/FontFile2 8 0 R/);
    assert.match(latin1, /\/ToUnicode 9 0 R/);

    const startxrefMatch = latin1.match(/startxref\n(\d+)\n%%EOF/);
    assert.ok(startxrefMatch, "missing startxref marker");
    const xrefOffset = Number(startxrefMatch[1]);
    assert.equal(latin1.slice(xrefOffset, xrefOffset + 4), "xref");
  }

  assert.equal(new Set([classic, blue, grid]).size, 3);
  assert.match(blue, /0\.039 0\.145 0\.251/); // dark navy hero banner
  assert.match(blue, /VISIT REF/); // 2-row hospital intake cell
  assert.match(grid, /0\.059 0\.239 0\.278/); // teal-slate left brand tile
});

test("buildPrescriptionPdf embeds custom PNG and JPEG doctor logos while preserving Bengali font object IDs", () => {
  const baseData = {
    code: "HLP-RX-20261229-LOGO",
    version: 1,
    status: "SIGNED",
    diagnosis: "Migraine",
    notes: "BP: 120/80",
    advice: "পর্যাপ্ত ঘুমান",
    lifestyleAdvice: null,
    dietAdvice: null,
    exerciseAdvice: null,
    investigationAdvice: null,
    followUpDate: null,
    signedAt: new Date("2026-12-29T06:00:00Z"),
    templateKey: "CLINICAL_BLUE" as const,
    patient: {
      name: "Karim Uddin",
      patientCode: "HLP-TEST-02",
      phone: "01711111111",
    },
    doctor: {
      code: "DOC-0005",
      name: "Dr. Ayesha Islam",
      nameBn: "ডা. আয়েশা ইসলাম",
      specialization: "Medicine",
      qualifications: "MBBS",
    },
    appointment: {
      code: "HL-TEST-2",
      appointmentDate: new Date("2026-12-29T00:00:00Z"),
      clinicalEncounter: { symptoms: "Headache" },
    },
    items: [
      {
        medicineName: "Napa",
        genericName: "Paracetamol",
        strength: "500 mg",
        dose: "1 tablet",
        route: "Oral",
        frequency: "1+0+1",
        duration: "3 days",
        quantity: "6 pcs",
        instructions: "After meal",
      },
    ],
    signedBy: { name: "Dr. Ayesha Islam" },
  };

  // Valid 1x1 RGBA PNG
  const customPng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  const pngPdf = Buffer.from(
    buildPrescriptionPdf({
      ...baseData,
      customLogoAsset: { bytes: customPng, mimeType: "image/png" },
    }),
  ).toString("latin1");

  assert.match(pngPdf, /\/Im1 11 0 R/);
  assert.match(pngPdf, /\/Width 1 \/Height 1/);
  assert.match(pngPdf, /\/SMask 12 0 R/);
  assert.match(pngPdf, /\/FontFile2 8 0 R/);
  assert.match(pngPdf, /\/ToUnicode 9 0 R/);
  const pngXrefMatch = pngPdf.match(/startxref\n(\d+)\n%%EOF/);
  assert.ok(pngXrefMatch, "missing startxref in PNG PDF");
  assert.equal(pngPdf.slice(Number(pngXrefMatch[1]), Number(pngXrefMatch[1]) + 4), "xref");

  // Minimal valid JPEG SOI + SOF0 (3x2, 3 components) + EOI
  const customJpeg = Buffer.from([
    0xff, 0xd8, // SOI
    0xff, 0xc0, // SOF0
    0x00, 0x11, // length = 17
    0x08, // precision
    0x00, 0x02, // height = 2
    0x00, 0x03, // width = 3
    0x03, // components = 3
    0x01, 0x11, 0x00,
    0x02, 0x11, 0x00,
    0x03, 0x11, 0x00,
    0xff, 0xd9, // EOI
  ]);
  const jpegPdf = Buffer.from(
    buildPrescriptionPdf({
      ...baseData,
      customLogoAsset: { bytes: customJpeg, mimeType: "image/jpeg" },
    }),
  ).toString("latin1");

  assert.match(jpegPdf, /\/Im1 11 0 R/);
  assert.match(jpegPdf, /\/Width 3 \/Height 2/);
  assert.match(jpegPdf, /\/Filter \/DCTDecode/);
  assert.doesNotMatch(jpegPdf, /\/SMask /);
  assert.match(jpegPdf, /\/FontFile2 8 0 R/);
  assert.match(jpegPdf, /\/ToUnicode 9 0 R/);
  const jpegXrefMatch = jpegPdf.match(/startxref\n(\d+)\n%%EOF/);
  assert.ok(jpegXrefMatch, "missing startxref in JPEG PDF");
  assert.equal(jpegPdf.slice(Number(jpegXrefMatch[1]), Number(jpegXrefMatch[1]) + 4), "xref");
});

test("pad, CSS, print view, and patient sheet implement full structural layouts for all 3 templates", () => {
  const pad = read("src/components/telemedicine/DoctorPrescriptionPad.tsx");
  assert.match(pad, /TemplateLayoutThumbnail/);
  assert.match(pad, /3 layouts/);
  assert.match(pad, /Change Logo/);
  assert.match(pad, /\/api\/admin\/healthcare\/prescriptions\/logo/);
  assert.match(pad, /<HolyLifeMark size=\{48\} title="Holy Life" \/>/);
  assert.doesNotMatch(pad, /lucide-react/);

  const css = read("src/app/admin/doctor-workspace.css");
  assert.match(css, /\.rx-pad-sheet\[data-rx-template="CLINICAL_BLUE"\] \.rx-pad-col-right[\s\S]*order:\s*1/);
  assert.match(css, /\.rx-pad-sheet\[data-rx-template="COMPACT_CLINIC"\] \.rx-pad-letterhead[\s\S]*grid-template-columns:\s*112px/);

  const printView = read("src/components/clinical/prescription-print-view.tsx");
  assert.match(printView, /resolvedTemplate === "CLINICAL_BLUE"/);
  assert.match(printView, /resolvedTemplate === "COMPACT_CLINIC"/);
  assert.match(printView, /grid-cols-\[68%_32%\]/); // swapped hospital layout
  assert.match(printView, /src=\{prescription\.doctor\.logoUrl\}/);

  const sheet = read("src/components/clinical/prescription-sheet.tsx");
  assert.match(sheet, /COMPACT_CLINIC/);
  assert.match(sheet, /md:order-1 md:col-span-8/); // swapped Rx on hospital layout

  const logoHelper = read("src/lib/clinical/prescription-logo.ts");
  assert.match(logoHelper, /doctor:rx-logo:/);
  assert.match(logoHelper, /getDoctorPrescriptionLogoUrl/);
  assert.match(logoHelper, /setDoctorPrescriptionLogoUrl/);
  assert.match(logoHelper, /loadPrescriptionLogoAsset/);

  const logoRoute = read("src/app/api/admin/healthcare/prescriptions/logo/route.ts");
  assert.match(logoRoute, /assertSameOrigin/);
  assert.match(logoRoute, /healthcare\.prescriptions\.prescription\.edit/);
  assert.match(logoRoute, /readManagedImageSelection/);
  assert.match(logoRoute, /persistPublicManagedImage/);
  assert.match(logoRoute, /DoctorPrescriptionLogo/);
});
