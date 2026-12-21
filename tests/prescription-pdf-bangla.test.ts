import assert from "node:assert/strict";
import test from "node:test";
import { buildPrescriptionPdf } from "../src/lib/clinical/prescription-pdf";

test("prescription PDF embeds NotoSansBengali CIDFont for Bangla advice without ??? fallback", () => {
  const buffer = buildPrescriptionPdf({
    code: "HLP-RX-20261217-BC90AB",
    version: 1,
    status: "SIGNED",
    diagnosis: "তীব্র জ্বর (Acute Pyrexia)",
    notes: "BP: 120/80 · Pulse: 78 bpm",
    advice: "পূর্ণ বিশ্রাম নিন\nপ্রচুর পানি ও তরল খাবার খাবেন",
    lifestyleAdvice: "দিনে ৭-৮ ঘণ্টা ঘুমাবেন",
    dietAdvice: "হালকা সহজপাচ্য খাবার ও স্যুপ খাবেন",
    exerciseAdvice: null,
    investigationAdvice: "CBC with ESR\nRBS",
    followUpDate: new Date("2026-12-31T00:00:00Z"),
    signedAt: new Date("2026-12-17T03:24:24Z"),
    patient: {
      name: "Demo Member",
      patientCode: "HLP-566MMY34",
      phone: "01700000000",
      gender: "MALE",
    },
    doctor: {
      code: "DOC-0004",
      name: "Dr. Sadia Rahman",
      nameBn: "ডা. সাদিয়া রহমান",
      specialization: "Metabolic & Clinical Nutrition",
      qualifications: "MBBS, FCPS (Medicine)",
      roomLabelBn: "কনসালটেশন রুম ২",
      locationBn: "Holy Life, রংপুর",
      phone: "01700000001",
      department: { name: "Lifestyle Medicine" },
    },
    appointment: {
      code: "HL-20261215-583663",
      appointmentDate: new Date("2026-12-15T00:00:00Z"),
      clinicalEncounter: { symptoms: "জ্বর ও দুর্বলতা ৩ দিন" },
    },
    items: [
      {
        medicineName: "Napa",
        genericName: "Paracetamol",
        strength: "500 mg",
        dose: "1 tablet",
        route: "Oral",
        frequency: "0+0+1",
        duration: "7 days",
        quantity: "7 pcs",
        instructions: "খাওয়ার পর (After meal)",
      },
    ],
    signedBy: { name: "Dr. Sadia Rahman" },
  });

  const bytes = Buffer.from(buffer);
  const latin1 = bytes.toString("latin1");

  assert.ok(latin1.startsWith("%PDF-1.4\n%HL53\n"));
  assert.ok(latin1.endsWith("%%EOF\n"));
  assert.doesNotMatch(latin1, /\?{3,}/);
  assert.match(latin1, /\/Subtype \/Type0/);
  assert.match(latin1, /\/BaseFont \/NotoSansBengali-Regular/);
  assert.match(latin1, /\/Encoding \/Identity-H/);
  assert.match(latin1, /\/FontFile2 8 0 R/);
  assert.match(latin1, /\/ToUnicode 9 0 R/);
  assert.match(latin1, /Chief Complaint/);
  assert.match(latin1, /On Examinations/);
  assert.match(latin1, /Diagnosis/);
  assert.match(latin1, /Investigation/);
  assert.match(latin1, /Rx,/);
  assert.match(latin1, /Signature/);
  assert.match(latin1, /Reg- No: DOC-0004/);
  assert.doesNotMatch(latin1, /EXERCISE ADVICE/i);
  assert.match(latin1, /Napa/);
  assert.match(latin1, /After meal/);

  // Verify xref table offsets point accurately to each PDF object
  const startxrefMatch = latin1.match(/startxref\n(\d+)\n%%EOF/);
  assert.ok(startxrefMatch, "missing startxref marker");
  const xrefOffset = Number(startxrefMatch[1]);
  assert.ok(latin1.slice(xrefOffset, xrefOffset + 4) === "xref");

  const objOffsetLines = latin1
    .slice(xrefOffset)
    .split("\n")
    .filter((line) => /^\d{10} 00000 n /.test(line));
  assert.ok(objOffsetLines.length >= 11);

  objOffsetLines.forEach((line, index) => {
    const objId = index + 1;
    const offset = Number(line.slice(0, 10));
    const slice = latin1.slice(offset, offset + 20);
    assert.ok(
      slice.startsWith(`${objId} 0 obj\n`),
      `Object ${objId} expected at byte offset ${offset}, got ${JSON.stringify(slice)}`,
    );
  });
});
