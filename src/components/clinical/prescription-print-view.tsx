"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Download, Printer } from "lucide-react";
import { HolyLifeMark } from "@/components/brand/holy-life-brand";
import {
  PRESCRIPTION_TEMPLATES,
  normalizePrescriptionTemplate,
  type PrescriptionTemplateKey,
} from "@/lib/clinical/prescription-templates";
import { cn } from "@/lib/utils";

export type PrescriptionPrintItem = {
  id: string;
  medicineName: string;
  genericName: string | null;
  strength: string | null;
  dose: string;
  route: string | null;
  frequency: string;
  duration: string;
  quantity: string | null;
  instructions: string | null;
};

export type PrescriptionPrintViewData = {
  code: string;
  version: number;
  status: string;
  diagnosis: string | null;
  notes?: string | null;
  advice: string | null;
  lifestyleAdvice: string | null;
  dietAdvice: string | null;
  exerciseAdvice: string | null;
  investigationAdvice: string | null;
  templateKey?: PrescriptionTemplateKey | string | null;
  followUpDate: string | null;
  signedAtLabel: string | null;
  signedByName: string | null;
  visitDateIso: string;
  appointmentCode: string;
  symptoms: string | null;
  clinicalNotes: string | null;
  doctor: {
    code?: string | null;
    name: string;
    nameBn?: string | null;
    designation?: string | null;
    designationBn?: string | null;
    specialization: string;
    specializationBn?: string | null;
    qualifications?: string | null;
    qualificationsBn?: string | null;
    roomLabel?: string | null;
    roomLabelBn?: string | null;
    location?: string | null;
    locationBn?: string | null;
    phone?: string | null;
    logoUrl?: string | null;
    departmentName?: string | null;
    visitingHours: string;
  };
  patient: {
    name: string;
    patientCode: string;
    phone?: string | null;
    address?: string | null;
    ageLabel?: string | null;
  };
  items: PrescriptionPrintItem[];
};

export type PrescriptionPrintSectionLabels = {
  investigation: string;
  lifestyle: string;
  diet: string;
  exercise: string;
};

const DEFAULT_SECTION_LABELS: PrescriptionPrintSectionLabels = {
  investigation: "Investigation advice",
  lifestyle: "Lifestyle advice",
  diet: "Diet advice",
  exercise: "Exercise advice",
};

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

function toBanglaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);
}

function formatMedicineStrength(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) return `${trimmed}mg`;
  return trimmed;
}

function formatSlashDate(isoOrDate: string | null | undefined): string {
  if (!isoOrDate) return "";
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return isoOrDate;
  return date.toLocaleDateString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function splitCleanLines(value: string | null | undefined): string[] {
  if (!value?.trim()) return [];
  return value
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•\-\*]\s*/, "").trim())
    .filter(Boolean);
}

function parseExaminationLines(
  notes: string | null | undefined,
  encounterNotes: string | null | undefined,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const source of [notes, encounterNotes]) {
    if (!source?.trim()) continue;
    for (const rawLine of source.split(/\r?\n/)) {
      const cleaned = rawLine
        .replace(/^O\/E:\s*/i, "")
        .replace(/·/g, " - ")
        .trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out;
}

function computeFollowUpDaysFromVisit(
  followUpIso: string | null,
  visitIso: string,
): number | null {
  if (!followUpIso) return null;
  const target = new Date(followUpIso);
  if (Number.isNaN(target.getTime())) return null;
  const base = new Date(visitIso);
  const startBase = Number.isNaN(base.getTime())
    ? new Date()
    : new Date(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate());
  const targetStart = new Date(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  const diff = Math.round((targetStart.getTime() - startBase.getTime()) / (1000 * 60 * 60 * 24));
  return diff >= 0 ? diff : null;
}

const PRINT_BTN_STYLES: Record<PrescriptionTemplateKey, { backgroundColor: string; color: string }> = {
  CLASSIC_GREEN: { backgroundColor: "#14593c", color: "#ffffff" },
  CLINICAL_BLUE: { backgroundColor: "#0a2540", color: "#ffffff" },
  COMPACT_CLINIC: { backgroundColor: "#0f3d47", color: "#ffffff" },
};

function SignatureAndReminders({
  prescription,
  followUpSlash,
  followUpDays,
  accentClass = "text-slate-900",
  align = "end",
}: {
  prescription: PrescriptionPrintViewData;
  followUpSlash: string;
  followUpDays: number | null;
  accentClass?: string;
  align?: "end" | "split";
}) {
  const sig = (
    <div className="w-[180px] shrink-0 text-center">
      <div className="border-t border-dashed border-slate-500 pt-1.5">
        <div className={cn("text-[11px] font-bold", accentClass)}>Signature</div>
        <div className="text-[10.5px] text-slate-700">
          {prescription.signedByName || prescription.doctor.name}
        </div>
        {prescription.signedAtLabel ? (
          <div className="mt-0.5 text-[9px] text-slate-500">{prescription.signedAtLabel}</div>
        ) : null}
      </div>
    </div>
  );

  const reminders = (
    <ul className="list-disc space-y-1 pl-4 text-[10.5px] leading-[1.4] text-slate-700">
      <li>
        {followUpSlash && followUpDays !== null
          ? `${toBanglaDigits(followUpDays)} দিন (${followUpSlash}) পরে আসবেন।`
          : ".................. দিন/সপ্তাহ/মাস পরে আসবেন।"}
      </li>
      <li>পরবর্তী সাক্ষাতের সময় প্রেসক্রিপশনসহ যাবতীয় পরীক্ষার কাগজ সঙ্গে আনবেন।</li>
    </ul>
  );

  if (align === "split") {
    return (
      <div className="mt-8 flex flex-wrap items-end justify-between gap-6 border-t border-slate-200/80 pt-4">
        <div className="min-w-0 flex-1">{reminders}</div>
        {sig}
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-4">
      <div className="flex justify-end">{sig}</div>
      {reminders}
    </div>
  );
}

export function PrescriptionPrintSheet({
  prescription,
  sectionLabels = DEFAULT_SECTION_LABELS,
  templateKey,
}: {
  prescription: PrescriptionPrintViewData;
  sectionLabels?: PrescriptionPrintSectionLabels;
  templateKey?: PrescriptionTemplateKey;
}) {
  const resolvedTemplate = normalizePrescriptionTemplate(
    templateKey ?? prescription.templateKey,
  );

  const bnDoctorName = useMemo(
    () => prescription.doctor.nameBn?.trim() || prescription.doctor.name.trim(),
    [prescription.doctor.name, prescription.doctor.nameBn],
  );

  const bnDoctorLines = useMemo(
    () =>
      [
        prescription.doctor.qualificationsBn ||
          prescription.doctor.qualifications ||
          "এমবিবিএস, বিসিএস (স্বাস্থ্য)",
        prescription.doctor.specializationBn ||
          prescription.doctor.specialization ||
          "কনসালটেন্ট ও বিশেষজ্ঞ চিকিৎসক",
        prescription.doctor.designationBn || prescription.doctor.designation || "",
        prescription.doctor.locationBn ||
          prescription.doctor.location ||
          "হলি লাইফ ইন্টিগ্রেটেড ওয়েলনেস ও হেলথকেয়ার",
      ]
        .map((line) => line.trim())
        .filter(Boolean),
    [prescription.doctor],
  );

  const enDoctorLines = useMemo(
    () =>
      [
        prescription.doctor.qualifications || "MBBS, Lifestyle & Preventive Medicine",
        prescription.doctor.specialization || "Holy Life Consultant",
        prescription.doctor.location ||
          (prescription.doctor.roomLabel
            ? `Holy Life Clinic - ${prescription.doctor.roomLabel}`
            : "Holy Life Integrated Wellness & Healthcare"),
        prescription.doctor.code ? `Reg- No: ${prescription.doctor.code}` : "",
      ]
        .map((line) => line.trim())
        .filter(Boolean),
    [prescription.doctor],
  );

  const complaintLines = useMemo(
    () => splitCleanLines(prescription.symptoms),
    [prescription.symptoms],
  );
  const examinationLines = useMemo(
    () => parseExaminationLines(prescription.notes, prescription.clinicalNotes),
    [prescription.notes, prescription.clinicalNotes],
  );
  const diagnosisLines = useMemo(
    () => splitCleanLines(prescription.diagnosis),
    [prescription.diagnosis],
  );
  const investigationLines = useMemo(
    () => splitCleanLines(prescription.investigationAdvice),
    [prescription.investigationAdvice],
  );
  const adviceLines = useMemo(
    () => splitCleanLines(prescription.advice).map((line) => line.replace(/^\d+[\.)]\s*/, "")),
    [prescription.advice],
  );

  const followUpSlash = formatSlashDate(prescription.followUpDate);
  const followUpDays = computeFollowUpDaysFromVisit(
    prescription.followUpDate,
    prescription.visitDateIso,
  );
  const visitSlash = formatSlashDate(prescription.visitDateIso) || "—";

  const chamberParts = [
    prescription.doctor.locationBn?.trim() ||
      prescription.doctor.location?.trim() ||
      "হলি লাইফ ইন্টিগ্রেটেড ওয়েলনেস ও হেলথকেয়ার",
    prescription.doctor.roomLabelBn?.trim() || prescription.doctor.roomLabel?.trim() || null,
  ].filter(Boolean);

  const structuredAdvice = [
    { label: sectionLabels.lifestyle, value: prescription.lifestyleAdvice?.trim() || "" },
    { label: sectionLabels.diet, value: prescription.dietAdvice?.trim() || "" },
    { label: sectionLabels.exercise, value: prescription.exerciseAdvice?.trim() || "" },
  ].filter((entry) => Boolean(entry.value));

  const clinicalSections = [
    { key: "cc", title: "Chief Complaint", lines: complaintLines, bold: false },
    { key: "oe", title: "On Examinations", lines: examinationLines, bold: false },
    { key: "dx", title: "Diagnosis", lines: diagnosisLines, bold: true },
    { key: "inv", title: sectionLabels.investigation, lines: investigationLines, bold: false },
  ];

  const renderAdviceAndFollowUp = (headingClass: string, labelClass: string) => (
    <>
      {adviceLines.length > 0 || structuredAdvice.length > 0 ? (
        <section className="pt-1">
          <h3 className={cn("text-[12px] font-bold", headingClass)}>উপদেশঃ</h3>
          {adviceLines.length > 0 ? (
            <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-[11.5px] leading-[1.45] text-slate-800">
              {adviceLines.map((line, index) => (
                <li key={`adv-${index}`}>{line}</li>
              ))}
            </ol>
          ) : null}
          {structuredAdvice.length > 0 ? (
            <div className="mt-2 space-y-1 text-[11px] leading-[1.4] text-slate-700">
              {structuredAdvice.map((entry) => (
                <p key={entry.label}>
                  <strong className={cn("font-semibold", labelClass)}>{entry.label}: </strong>
                  {entry.value}
                </p>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="pt-1 text-[11.5px]">
        <span className={cn("font-bold", labelClass)}>পরবর্তী সাক্ষাতঃ </span>
        <span className="text-slate-900">
          {followUpSlash
            ? followUpDays !== null
              ? `${toBanglaDigits(followUpDays)} দিন পর (${followUpSlash})`
              : followUpSlash
            : "নির্ধারিত তারিখ নেই"}
        </span>
      </section>
    </>
  );

  /* =========================================================================
     LAYOUT 2: MODERN HOSPITAL — Full Dark Navy Banner + Swapped (Rx Left)
     ========================================================================= */
  if (resolvedTemplate === "CLINICAL_BLUE") {
    return (
      <article
        aria-label={`Prescription ${prescription.code}`}
        className="rx-print-sheet mx-auto flex min-h-[297mm] w-[210mm] max-w-full flex-col justify-between overflow-hidden border border-[#b7cde0] bg-white text-[#17201d] shadow-xl print:box-border print:min-h-[297mm] print:w-full print:max-w-none print:border-0 print:shadow-none"
        data-rx-template="CLINICAL_BLUE"
      >
        <div className="flex flex-1 flex-col">
          {/* Full-bleed dark navy hospital hero banner — logo anchored LEFT */}
          <header className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-4 bg-[#0a2540] px-[9mm] py-5 text-white [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
            <div className="flex flex-col items-center justify-center rounded-xl bg-white px-2.5 py-2 shadow-sm">
              <HolyLifeMark size={38} src={prescription.doctor.logoUrl} title="Holy Life" />
              <span className="mt-0.5 text-[7.5px] font-bold tracking-[0.14em] text-[#0a2540]">
                HOLY LIFE
              </span>
            </div>
            <div className="min-w-0 text-left">
              <h1 className="text-[14.5px] leading-tight font-bold text-white">
                {prescription.doctor.name.toUpperCase()}
              </h1>
              <div className="mt-1 space-y-0.5 text-[10px] leading-[1.35] text-sky-200">
                {enDoctorLines.map((line, index) => (
                  <p key={`en-${index}`}>{line}</p>
                ))}
              </div>
            </div>
            <div className="min-w-0 text-right">
              <h2 className="text-[14.5px] leading-tight font-bold text-white">{bnDoctorName}</h2>
              <div className="mt-1 space-y-0.5 text-[10px] leading-[1.35] text-sky-200">
                {bnDoctorLines.map((line, index) => (
                  <p key={`bn-${index}`}>{line}</p>
                ))}
              </div>
            </div>
          </header>

          {/* 2-Row Boxed Hospital Patient Intake Grid */}
          <section
            aria-label="Patient information"
            className="grid grid-cols-3 gap-2 border-b-2 border-[#0284c7] bg-[#edf5fc] px-[9mm] py-3 text-[10.5px] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
          >
            {[
              { label: "Patient / নামঃ", value: prescription.patient.name },
              { label: "Patient ID", value: prescription.patient.patientCode },
              { label: "Date / তারিখঃ", value: visitSlash },
              { label: "Age / বয়সঃ", value: prescription.patient.ageLabel?.trim() || "—" },
              { label: "Address / ঠিকানাঃ", value: prescription.patient.address?.trim() || "—" },
              { label: "Visit Ref", value: prescription.appointmentCode },
            ].map((cell) => (
              <div
                className="rounded-md border border-[#cfe0ef] bg-white px-2.5 py-1.5"
                key={cell.label}
              >
                <span className="block text-[8.5px] font-bold uppercase tracking-wider text-[#0369a1]">
                  {cell.label}
                </span>
                <strong className="block truncate text-[11px] font-semibold text-slate-900">
                  {cell.value}
                </strong>
              </div>
            ))}
          </section>

          {/* SWAPPED 2-Column Body: Rx LEFT (68%) | Clinical Summary RIGHT (32%) */}
          <div className="grid flex-1 grid-cols-[68%_32%]">
            <section className="flex flex-col justify-between px-[9mm] pt-4 pb-4 pr-5">
              <div className="space-y-5">
                <div>
                  <div className="flex items-baseline justify-between border-b border-sky-100 pb-1.5">
                    <span className="font-serif text-[26px] leading-none font-bold text-[#0284c7]">
                      Rx,
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#0369a1]">
                      Prescribed Medications ({prescription.items.length})
                    </span>
                  </div>

                  {prescription.items.length > 0 ? (
                    <ol className="mt-3 space-y-2.5">
                      {prescription.items.map((item, index) => {
                        const strengthLabel = formatMedicineStrength(item.strength);
                        return (
                          <li
                            className="rounded-lg border border-[#d5e5f2] border-l-[3.5px] border-l-[#0284c7] bg-[#f8fbfe] px-3 py-2 text-[11px] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
                            key={item.id}
                          >
                            <div className="flex items-baseline justify-between gap-2 text-slate-900">
                              <div className="min-w-0">
                                <span className="mr-1.5 font-bold text-[#0a2540]">
                                  {index + 1}.
                                </span>
                                <strong className="font-bold">{item.medicineName}</strong>
                                {strengthLabel ? (
                                  <span className="ml-2 text-[10.5px] font-semibold text-[#0369a1]">
                                    {strengthLabel}
                                  </span>
                                ) : null}
                                {item.genericName ? (
                                  <span className="ml-1.5 text-[10px] text-slate-500">
                                    ({item.genericName})
                                  </span>
                                ) : null}
                              </div>
                              <span className="shrink-0 text-[10.5px] font-semibold text-[#0a2540]">
                                {item.duration || "—"}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 pl-4 text-[10.5px]">
                              <span className="rounded bg-[#e0f2fe] px-1.5 py-0.5 font-mono font-semibold text-[#0369a1]">
                                {item.frequency || item.dose || "—"}
                              </span>
                              <span className="text-slate-700">
                                {item.instructions?.trim() || "—"}
                              </span>
                              {item.quantity ? (
                                <span className="text-slate-500">· Qty {item.quantity}</span>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="mt-3 text-xs text-slate-400">No medicines recorded.</p>
                  )}
                </div>

                {renderAdviceAndFollowUp("text-[#0a2540]", "text-[#0369a1]")}
              </div>

              <SignatureAndReminders
                accentClass="text-[#0a2540]"
                followUpDays={followUpDays}
                followUpSlash={followUpSlash}
                prescription={prescription}
              />
            </section>

            <aside className="flex flex-col gap-4 border-l-2 border-[#cbd9e6] bg-[#f4f8fc] px-4 pt-4 pb-4 pr-[9mm] text-[10.5px] leading-[1.4] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
              {clinicalSections.map((sec) => (
                <section key={sec.key}>
                  <h3 className="border-b border-[#cbd9e6] pb-1 text-[10px] font-bold uppercase tracking-wider text-[#0a2540]">
                    {sec.title}
                  </h3>
                  {sec.lines.length > 0 ? (
                    <ul
                      className={cn(
                        "mt-1.5 list-disc space-y-0.5 pl-4 text-slate-800",
                        sec.bold && "font-semibold text-slate-900",
                      )}
                    >
                      {sec.lines.map((line, index) => (
                        <li key={`${sec.key}-${index}`}>{line}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-slate-400">—</p>
                  )}
                </section>
              ))}
            </aside>
          </div>
        </div>

        {/* Full-bleed dark navy hospital footer */}
        <footer className="flex items-start justify-between gap-4 border-t-[3px] border-[#0284c7] bg-[#0a2540] px-[9mm] py-3 text-[10.5px] leading-[1.4] text-sky-100 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
          <div>
            <p>
              <strong className="font-semibold text-sky-300">চেম্বারঃ </strong>
              {chamberParts.join(", রুমঃ ")}
            </p>
            {prescription.doctor.phone ? (
              <p>
                <strong className="font-semibold text-sky-300">সিরিয়ালের জন্যঃ </strong>
                {prescription.doctor.phone}
              </p>
            ) : null}
          </div>
          <div className="shrink-0 text-right">
            <strong className="block font-semibold text-sky-300">রোগী দেখার সময়ঃ</strong>
            <span>{prescription.doctor.visitingHours}</span>
          </div>
        </footer>
      </article>
    );
  }

  /* =========================================================================
     LAYOUT 3: MEDICAL GRID — Side Brand Tile + Boxed Cards + Zebra Rx Table
     ========================================================================= */
  if (resolvedTemplate === "COMPACT_CLINIC") {
    return (
      <article
        aria-label={`Prescription ${prescription.code}`}
        className="rx-print-sheet mx-auto flex min-h-[297mm] w-[210mm] max-w-full flex-col justify-between overflow-hidden border-[1.5px] border-[#0f3d47] bg-white text-[#17201d] shadow-xl print:box-border print:min-h-[297mm] print:w-full print:max-w-none print:shadow-none"
        data-rx-template="COMPACT_CLINIC"
      >
        <div className="flex flex-1 flex-col">
          {/* Asymmetric Split Header: Left Dark Teal Brand Tile | Right Dual Doctor Box */}
          <header className="grid grid-cols-[110px_minmax(0,1fr)_minmax(0,1fr)] border-b-2 border-[#0f3d47] bg-[#f4fafa] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
            <div className="flex flex-col items-center justify-center bg-[#0f3d47] px-3 py-4 text-center text-white [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
              <div className="rounded-lg bg-white p-1.5 shadow-sm">
                <HolyLifeMark size={38} src={prescription.doctor.logoUrl} title="Holy Life" />
              </div>
              <span className="mt-1.5 text-[7.5px] font-bold tracking-[0.16em] text-teal-100">
                HOLY LIFE
              </span>
            </div>
            <div className="border-r border-[#c3d8d9] px-4 py-3">
              <h1 className="text-[14.5px] leading-tight font-bold text-[#0f3d47]">
                {bnDoctorName}
              </h1>
              <div className="mt-1 space-y-0.5 text-[10px] leading-[1.35] text-[#285b64]">
                {bnDoctorLines.map((line, index) => (
                  <p key={`bn-${index}`}>{line}</p>
                ))}
              </div>
            </div>
            <div className="px-4 py-3">
              <h2 className="text-[14px] leading-tight font-bold text-[#0f3d47]">
                {prescription.doctor.name.toUpperCase()}
              </h2>
              <div className="mt-1 space-y-0.5 text-[10px] leading-[1.35] text-[#285b64]">
                {enDoctorLines.map((line, index) => (
                  <p key={`en-${index}`}>{line}</p>
                ))}
              </div>
            </div>
          </header>

          {/* Cell-Divided Bordered Patient Strip */}
          <section
            aria-label="Patient information"
            className="grid grid-cols-[1.6fr_1fr_1.2fr_0.7fr_0.9fr] divide-x divide-[#bfd7d8] border-b-2 border-[#0f3d47] bg-[#edf6f6] text-[10.5px] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
          >
            {[
              { label: "নামঃ", value: prescription.patient.name },
              { label: "ID:", value: prescription.patient.patientCode },
              { label: "ঠিকানাঃ", value: prescription.patient.address?.trim() || "—" },
              { label: "বয়সঃ", value: prescription.patient.ageLabel?.trim() || "—" },
              { label: "তারিখঃ", value: visitSlash },
            ].map((cell) => (
              <div className="min-w-0 px-2.5 py-2" key={cell.label}>
                <strong className="font-bold text-[#0f3d47]">{cell.label} </strong>
                <span className="truncate font-semibold text-slate-900">{cell.value}</span>
              </div>
            ))}
          </section>

          {/* 35% Left Framed Clinical Cards | 65% Right Structured Zebra Rx Table */}
          <div className="grid flex-1 grid-cols-[35%_65%]">
            <aside className="flex flex-col gap-2.5 border-r-2 border-[#0f3d47] bg-[#f7fbfb] p-3 text-[10.5px] leading-[1.38] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
              {clinicalSections.map((sec) => (
                <section
                  className="overflow-hidden rounded-md border border-[#c3d9da] bg-white"
                  key={sec.key}
                >
                  <h3 className="border-b border-[#c3d9da] bg-[#e1efef] px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wider text-[#0f3d47] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
                    {sec.title}
                  </h3>
                  <div className="px-2.5 py-2">
                    {sec.lines.length > 0 ? (
                      <ul
                        className={cn(
                          "list-disc space-y-0.5 pl-3.5 text-slate-800",
                          sec.bold && "font-semibold text-slate-900",
                        )}
                      >
                        {sec.lines.map((line, index) => (
                          <li key={`${sec.key}-${index}`}>{line}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-slate-400">—</p>
                    )}
                  </div>
                </section>
              ))}
            </aside>

            <section className="flex flex-col justify-between p-4">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between border-b-2 border-[#0f3d47] pb-1.5">
                    <span className="font-serif text-[24px] leading-none font-bold text-[#0f3d47]">
                      Rx,
                    </span>
                    <span className="rounded bg-[#e1efef] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#0f3d47]">
                      {prescription.code}
                    </span>
                  </div>

                  {prescription.items.length > 0 ? (
                    <ol className="mt-2.5 space-y-2">
                      {prescription.items.map((item, index) => {
                        const strengthLabel = formatMedicineStrength(item.strength);
                        const isEven = index % 2 === 1;
                        return (
                          <li
                            className={cn(
                              "rounded-md border border-[#c3d9da] px-3 py-2 text-[11px]",
                              isEven
                                ? "bg-[#f4fafa] [print-color-adjust:exact] [-webkit-print-color-adjust:exact]"
                                : "bg-white",
                            )}
                            key={item.id}
                          >
                            <div className="flex items-center gap-2">
                              <span className="inline-flex size-[18px] shrink-0 items-center justify-center rounded-full bg-[#0f3d47] text-[9.5px] font-bold text-white [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
                                {index + 1}
                              </span>
                              <strong className="font-bold text-slate-900">
                                {item.medicineName}
                              </strong>
                              {strengthLabel ? (
                                <span className="text-[10.5px] font-semibold text-[#0d9488]">
                                  {strengthLabel}
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-1.5 grid grid-cols-3 divide-x divide-[#cfe1e1] rounded border border-[#d6e6e6] bg-white text-[10px]">
                              <span className="px-2 py-1 font-medium text-slate-800">
                                {item.frequency || item.dose || "—"}
                              </span>
                              <span className="px-2 py-1 text-center text-slate-700">
                                {item.instructions?.trim() || "—"}
                              </span>
                              <span className="px-2 py-1 text-right font-medium text-slate-800">
                                {item.duration || "—"}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="mt-3 text-xs text-slate-400">No medicines recorded.</p>
                  )}
                </div>

                {renderAdviceAndFollowUp("text-[#0f3d47]", "text-[#0f3d47]")}
              </div>

              <SignatureAndReminders
                accentClass="text-[#0f3d47]"
                followUpDays={followUpDays}
                followUpSlash={followUpSlash}
                prescription={prescription}
              />
            </section>
          </div>
        </div>

        {/* Boxed 2-Column Hospital Footer with Center Divider */}
        <footer className="grid grid-cols-[1.5fr_1fr] divide-x divide-[#bfd7d8] border-t-2 border-[#0f3d47] bg-[#edf6f6] text-[10.5px] leading-[1.4] text-slate-800 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
          <div className="px-4 py-2.5">
            <p>
              <strong className="font-semibold text-[#0f3d47]">চেম্বারঃ </strong>
              {chamberParts.join(", রুমঃ ")}
            </p>
            {prescription.doctor.phone ? (
              <p>
                <strong className="font-semibold text-[#0f3d47]">সিরিয়ালের জন্যঃ </strong>
                {prescription.doctor.phone}
              </p>
            ) : null}
          </div>
          <div className="px-4 py-2.5 text-right">
            <strong className="block font-semibold text-[#0f3d47]">রোগী দেখার সময়ঃ</strong>
            <span>{prescription.doctor.visitingHours}</span>
          </div>
        </footer>
      </article>
    );
  }

  /* =========================================================================
     LAYOUT 1: CLASSIC CHAMBER (Default Authentic Bangladeshi Pad)
     ========================================================================= */
  return (
    <article
      aria-label={`Prescription ${prescription.code}`}
      className="rx-print-sheet mx-auto flex min-h-[297mm] w-[210mm] max-w-full flex-col justify-between border border-slate-200 bg-white px-[9mm] py-[8mm] text-[#17201d] shadow-xl print:box-border print:min-h-[297mm] print:w-full print:max-w-none print:border-0 print:px-[10mm] print:py-[9mm] print:shadow-none"
      data-rx-template="CLASSIC_GREEN"
    >
      <div className="flex flex-1 flex-col">
        {/* 1. Three-Column Bilingual Letterhead */}
        <header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 border-b-2 border-[#14593c] pb-3">
          <div className="min-w-0 text-left">
            <h1 className="text-[15px] leading-tight font-bold text-[#14593c]">{bnDoctorName}</h1>
            <div className="mt-1 space-y-0.5 text-[10.5px] leading-[1.35] text-slate-700">
              {bnDoctorLines.map((line, index) => (
                <p key={`bn-meta-${index}`}>{line}</p>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-xl border-[1.5px] border-[#14593c] bg-white px-3 py-2">
            <HolyLifeMark size={40} src={prescription.doctor.logoUrl} title="Holy Life" />
            <span className="mt-0.5 text-[8px] font-bold tracking-[0.14em] text-[#14593c]">
              HOLY LIFE
            </span>
          </div>

          <div className="min-w-0 text-right">
            <h2 className="text-[14px] leading-tight font-bold tracking-tight text-[#14593c]">
              {prescription.doctor.name.toUpperCase()}
            </h2>
            <div className="mt-1 space-y-0.5 text-[10.5px] leading-[1.35] text-slate-700">
              {enDoctorLines.map((line, index) => (
                <p key={`en-meta-${index}`}>{line}</p>
              ))}
            </div>
          </div>
        </header>

        {/* 2. Single-Row Patient Strip */}
        <section
          aria-label="Patient information"
          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-[#14593c] py-2 text-[11px] sm:flex-nowrap print:flex-nowrap"
        >
          <span className="min-w-0 truncate">
            <strong className="font-semibold text-[#14593c]">নামঃ </strong>
            <span className="font-semibold text-slate-900">{prescription.patient.name}</span>
          </span>
          <span className="shrink-0">
            <strong className="font-semibold text-[#14593c]">ID: </strong>
            <span className="font-medium text-slate-900">{prescription.patient.patientCode}</span>
          </span>
          <span className="min-w-0 truncate">
            <strong className="font-semibold text-[#14593c]">ঠিকানাঃ </strong>
            <span className="text-slate-800">{prescription.patient.address?.trim() || "—"}</span>
          </span>
          <span className="shrink-0">
            <strong className="font-semibold text-[#14593c]">বয়সঃ </strong>
            <span className="text-slate-900">{prescription.patient.ageLabel?.trim() || "—"}</span>
          </span>
          <span className="shrink-0">
            <strong className="font-semibold text-[#14593c]">তারিখঃ </strong>
            <span className="font-medium text-slate-900">{visitSlash}</span>
          </span>
        </section>

        {/* 3. Authentic 2-Column Prescription Body */}
        <div className="grid flex-1 grid-cols-[32%_68%]">
          <aside className="flex flex-col gap-4 border-r-[1.5px] border-[#14593c] pt-3.5 pr-3.5 pb-4 text-[11px] leading-[1.4]">
            {clinicalSections.map((sec) => (
              <section key={sec.key}>
                <h3 className="text-[11.5px] font-bold text-[#14593c]">{sec.title}</h3>
                {sec.lines.length > 0 ? (
                  <ul
                    className={cn(
                      "mt-1 list-disc space-y-0.5 pl-4 text-slate-800",
                      sec.bold && "font-medium text-slate-900",
                    )}
                  >
                    {sec.lines.map((line, index) => (
                      <li key={`${sec.key}-${index}`}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-slate-400">—</p>
                )}
              </section>
            ))}
          </aside>

          <section className="flex flex-col justify-between pt-3 pb-3 pl-5">
            <div className="space-y-5">
              <div>
                <div className="font-serif text-[26px] leading-none font-bold text-[#14593c]">
                  Rx,
                </div>

                {prescription.items.length > 0 ? (
                  <ol className="mt-3 space-y-3">
                    {prescription.items.map((item, index) => {
                      const strengthLabel = formatMedicineStrength(item.strength);
                      return (
                        <li className="text-[11.5px]" key={item.id}>
                          <div className="flex items-baseline text-slate-900">
                            <span className="mr-1.5 font-semibold">{index + 1}.</span>
                            <span className="font-semibold">{item.medicineName}</span>
                            {strengthLabel ? (
                              <span className="ml-4 font-medium text-slate-700">
                                {strengthLabel}
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-1 grid grid-cols-3 gap-2 pl-5 text-[11px] text-slate-700">
                            <span>{item.frequency || item.dose || "—"}</span>
                            <span className="text-center">
                              {item.instructions?.trim() || "—"}
                            </span>
                            <span className="text-right">
                              {item.duration || "—"}
                              {item.quantity ? ` (${item.quantity})` : ""}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="mt-3 text-xs text-slate-400">No medicines recorded.</p>
                )}
              </div>

              {renderAdviceAndFollowUp("text-[#14593c]", "text-[#14593c]")}
            </div>

            <SignatureAndReminders
              accentClass="text-slate-900"
              followUpDays={followUpDays}
              followUpSlash={followUpSlash}
              prescription={prescription}
            />
          </section>
        </div>
      </div>

      {/* 4. Full-Width Bottom Chamber Footer */}
      <footer className="flex items-start justify-between gap-4 border-t-2 border-[#14593c] pt-2.5 text-[10.5px] leading-[1.4] text-slate-800">
        <div>
          <p>
            <strong className="font-semibold text-[#14593c]">চেম্বারঃ </strong>
            {chamberParts.join(", রুমঃ ")}
          </p>
          {prescription.doctor.phone ? (
            <p>
              <strong className="font-semibold text-[#14593c]">সিরিয়ালের জন্যঃ </strong>
              {prescription.doctor.phone}
            </p>
          ) : null}
        </div>
        <div className="shrink-0 text-right">
          <strong className="block font-semibold text-[#14593c]">রোগী দেখার সময়ঃ</strong>
          <span>{prescription.doctor.visitingHours}</span>
        </div>
      </footer>
    </article>
  );
}

export function PrescriptionPrintView({
  prescription,
  backHref,
  pdfHref,
  autoPrint = false,
  statusLabel,
  sectionLabels = DEFAULT_SECTION_LABELS,
}: {
  prescription: PrescriptionPrintViewData;
  backHref: string;
  pdfHref: string;
  autoPrint?: boolean;
  statusLabel?: string;
  sectionLabels?: PrescriptionPrintSectionLabels;
}) {
  const autoPrintedRef = useRef(false);
  const [activeTemplate, setActiveTemplate] = useState<PrescriptionTemplateKey>(() =>
    normalizePrescriptionTemplate(prescription.templateKey),
  );
  const resolvedPdfHref = pdfHref.includes("?")
    ? `${pdfHref}&template=${activeTemplate}`
    : `${pdfHref}?template=${activeTemplate}`;

  useEffect(() => {
    if (!autoPrint || autoPrintedRef.current) return;
    autoPrintedRef.current = true;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const triggerPrint = () => {
      if (cancelled) return;
      timer = setTimeout(() => {
        if (!cancelled) {
          window.print();
        }
      }, 250);
    };

    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(triggerPrint).catch(triggerPrint);
    } else {
      triggerPrint();
    }

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [autoPrint]);

  const isSigned = prescription.status === "SIGNED";
  const resolvedStatusLabel =
    statusLabel ?? (isSigned ? "Signed" : prescription.status === "VOIDED" ? "Voided" : "Draft");

  return (
    <div className="rx-print-host min-h-screen bg-[#eef3f0] pb-10 text-[#17201d] print:min-h-0 print:bg-white print:pb-0">
      <style>{`@media print { @page { size: A4 portrait; margin: 0; } }`}</style>

      <header className="rx-print-toolbar no-print sticky top-0 z-30 border-b border-emerald-950/10 bg-white/95 backdrop-blur-sm print:hidden">
        <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              href={backHref}
            >
              <ArrowLeft className="size-3.5" />
              Back
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="truncate font-mono text-sm font-bold text-slate-900">
                  {prescription.code}
                </strong>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                    isSigned
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-amber-200 bg-amber-50 text-amber-800",
                  )}
                >
                  {resolvedStatusLabel} · v{prescription.version}
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500">
                A4 Prescription Print View · {prescription.doctor.name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              aria-label="Prescription print template"
              className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
              role="radiogroup"
            >
              {PRESCRIPTION_TEMPLATES.map((tpl) => {
                const selected = activeTemplate === tpl.key;
                return (
                  <button
                    aria-checked={selected}
                    className={cn(
                      "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition",
                      selected
                        ? "bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200"
                        : "text-slate-600 hover:text-slate-900",
                    )}
                    key={tpl.key}
                    onClick={() => setActiveTemplate(tpl.key)}
                    role="radio"
                    type="button"
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full"
                      style={{ backgroundColor: tpl.primaryHex }}
                    />
                    {tpl.badgeText}
                  </button>
                );
              })}
            </div>
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              href={resolvedPdfHref}
            >
              <Download className="size-3.5" />
              Download PDF
            </Link>
            <button
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white shadow-xs transition hover:opacity-95"
              onClick={() => window.print()}
              style={PRINT_BTN_STYLES[activeTemplate]}
              type="button"
            >
              <Printer className="size-3.5" />
              Print Prescription
            </button>
          </div>
        </div>
      </header>

      {!isSigned ? (
        <div className="no-print mx-auto mt-4 max-w-[210mm] px-4 sm:px-0 print:hidden">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div>
              <strong className="font-semibold">Not a finalized prescription</strong>
              <p className="mt-0.5 text-amber-800">
                This copy is {resolvedStatusLabel.toLowerCase()} and should not be treated as a
                signed clinical instruction.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <main className="mx-auto mt-6 px-3 sm:px-4 print:m-0 print:p-0">
        <PrescriptionPrintSheet
          prescription={prescription}
          sectionLabels={sectionLabels}
          templateKey={activeTemplate}
        />
      </main>
    </div>
  );
}
