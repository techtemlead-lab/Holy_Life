"use client";

import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Download, Printer } from "lucide-react";
import { HolyLifeMark } from "@/components/brand/holy-life-brand";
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

export function PrescriptionPrintSheet({
  prescription,
  sectionLabels = DEFAULT_SECTION_LABELS,
}: {
  prescription: PrescriptionPrintViewData;
  sectionLabels?: PrescriptionPrintSectionLabels;
}) {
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

  return (
    <article
      aria-label={`Prescription ${prescription.code}`}
      className="rx-print-sheet mx-auto flex min-h-[297mm] w-[210mm] max-w-full flex-col justify-between border border-slate-200 bg-white px-[9mm] py-[8mm] text-[#17201d] shadow-xl print:box-border print:min-h-[297mm] print:w-full print:max-w-none print:border-0 print:px-[10mm] print:py-[9mm] print:shadow-none"
    >
      <div className="flex flex-1 flex-col">
        {/* 1. Three-Column Bilingual Letterhead */}
        <header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 border-b-2 border-[#14593c] pb-3">
          <div className="min-w-0 text-left">
            <h1 className="text-[15px] leading-tight font-bold text-[#14593c]">
              {bnDoctorName}
            </h1>
            <div className="mt-1 space-y-0.5 text-[10.5px] leading-[1.35] text-slate-700">
              {bnDoctorLines.map((line, index) => (
                <p key={`bn-meta-${index}`}>{line}</p>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-xl border-[1.5px] border-[#14593c] bg-white px-3 py-2">
            <HolyLifeMark size={40} title="Holy Life" />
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
            <span className="font-semibold text-slate-900">
              {prescription.patient.name}
            </span>
          </span>
          <span className="shrink-0">
            <strong className="font-semibold text-[#14593c]">ID: </strong>
            <span className="font-medium text-slate-900">
              {prescription.patient.patientCode}
            </span>
          </span>
          <span className="min-w-0 truncate">
            <strong className="font-semibold text-[#14593c]">ঠিকানাঃ </strong>
            <span className="text-slate-800">
              {prescription.patient.address?.trim() || "—"}
            </span>
          </span>
          <span className="shrink-0">
            <strong className="font-semibold text-[#14593c]">বয়সঃ </strong>
            <span className="text-slate-900">
              {prescription.patient.ageLabel?.trim() || "—"}
            </span>
          </span>
          <span className="shrink-0">
            <strong className="font-semibold text-[#14593c]">তারিখঃ </strong>
            <span className="font-medium text-slate-900">{visitSlash}</span>
          </span>
        </section>

        {/* 3. Authentic 2-Column Prescription Body */}
        <div className="grid flex-1 grid-cols-[32%_68%]">
          {/* Left Clinical Column with full-height #14593c divider */}
          <aside className="flex flex-col gap-4 border-r-[1.5px] border-[#14593c] pt-3.5 pr-3.5 pb-4 text-[11px] leading-[1.4]">
            <section>
              <h3 className="text-[11.5px] font-bold text-[#14593c]">Chief Complaint</h3>
              {complaintLines.length > 0 ? (
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-800">
                  {complaintLines.map((line, index) => (
                    <li key={`cc-${index}`}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-400">—</p>
              )}
            </section>

            <section>
              <h3 className="text-[11.5px] font-bold text-[#14593c]">On Examinations</h3>
              {examinationLines.length > 0 ? (
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-800">
                  {examinationLines.map((line, index) => (
                    <li key={`oe-${index}`}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-400">—</p>
              )}
            </section>

            <section>
              <h3 className="text-[11.5px] font-bold text-[#14593c]">Diagnosis</h3>
              {diagnosisLines.length > 0 ? (
                <ul className="mt-1 list-disc space-y-0.5 pl-4 font-medium text-slate-900">
                  {diagnosisLines.map((line, index) => (
                    <li key={`dx-${index}`}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-400">—</p>
              )}
            </section>

            <section>
              <h3 className="text-[11.5px] font-bold text-[#14593c]">
                {sectionLabels.investigation}
              </h3>
              {investigationLines.length > 0 ? (
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-800">
                  {investigationLines.map((line, index) => (
                    <li key={`inv-${index}`}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-400">—</p>
              )}
            </section>
          </aside>

          {/* Right Rx Column */}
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

              {/* Advice / উপদেশঃ */}
              {adviceLines.length > 0 || structuredAdvice.length > 0 ? (
                <section className="pt-1">
                  <h3 className="text-[12px] font-bold text-[#14593c]">উপদেশঃ</h3>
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
                          <strong className="font-semibold text-[#14593c]">
                            {entry.label}:{" "}
                          </strong>
                          {entry.value}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </section>
              ) : null}

              {/* Follow-up / পরবর্তী সাক্ষাতঃ */}
              <section className="pt-1 text-[11.5px]">
                <span className="font-bold text-[#14593c]">পরবর্তী সাক্ষাতঃ </span>
                <span className="text-slate-900">
                  {followUpSlash
                    ? followUpDays !== null
                      ? `${toBanglaDigits(followUpDays)} দিন পর (${followUpSlash})`
                      : followUpSlash
                    : "নির্ধারিত তারিখ নেই"}
                </span>
              </section>
            </div>

            {/* Bottom Signature & Bangla Reminders */}
            <div className="mt-8 space-y-4">
              <div className="flex justify-end">
                <div className="w-[180px] text-center">
                  <div className="border-t border-dashed border-slate-500 pt-1.5">
                    <div className="text-[11px] font-bold text-slate-900">Signature</div>
                    <div className="text-[10.5px] text-slate-700">
                      {prescription.signedByName || prescription.doctor.name}
                    </div>
                    {prescription.signedAtLabel ? (
                      <div className="mt-0.5 text-[9px] text-slate-500">
                        {prescription.signedAtLabel}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              <ul className="list-disc space-y-1 pl-4 text-[10.5px] leading-[1.4] text-slate-700">
                <li>
                  {followUpSlash && followUpDays !== null
                    ? `${toBanglaDigits(followUpDays)} দিন (${followUpSlash}) পরে আসবেন।`
                    : ".................. দিন/সপ্তাহ/মাস পরে আসবেন।"}
                </li>
                <li>
                  পরবর্তী সাক্ষাতের সময় প্রেসক্রিপশনসহ যাবতীয় পরীক্ষার কাগজ সঙ্গে আনবেন।
                </li>
              </ul>
            </div>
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

      {/* Top Action Toolbar (screen only) */}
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
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              href={pdfHref}
            >
              <Download className="size-3.5" />
              Download PDF
            </Link>
            <button
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#14593c] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0f462f]"
              onClick={() => window.print()}
              style={{ color: "#ffffff" }}
              type="button"
            >
              <Printer className="size-3.5" />
              Print Prescription
            </button>
          </div>
        </div>
      </header>

      {/* Non-signed notice banner */}
      {!isSigned ? (
        <div className="no-print mx-auto mt-4 max-w-[210mm] px-4 sm:px-0 print:hidden">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div>
              <strong className="font-semibold">Not a finalized prescription</strong>
              <p className="mt-0.5 text-amber-800">
                This copy is {resolvedStatusLabel.toLowerCase()} and should not be treated as a signed clinical instruction.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Authentic Holy Life Bangladesh A4 Doctor Prescription Pad */}
      <main className="mx-auto mt-6 px-3 sm:px-4 print:m-0 print:p-0">
        <PrescriptionPrintSheet prescription={prescription} sectionLabels={sectionLabels} />
      </main>
    </div>
  );
}
