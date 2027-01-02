"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { HolyLifeMark } from "@/components/brand/holy-life-brand";
import { Icon } from "@/components/ui/icon";
import type { PrescriptionFormLibrary } from "@/lib/clinical/prescription-library";
import {
  PRESCRIPTION_TEMPLATES,
  normalizePrescriptionTemplate,
  type PrescriptionTemplateKey,
} from "@/lib/clinical/prescription-templates";

export type PadAppointmentOption = {
  id: string;
  code: string;
  status?: string;
  appointmentDateLabel: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  patientGender: string | null;
  patientDobIso: string | null;
  patientBloodGroup: string | null;
  patientAllergies: string | null;
  patientAddress?: string | null;
  doctorCode?: string | null;
  doctorName: string;
  doctorNameBn?: string | null;
  doctorDesignation?: string | null;
  doctorDesignationBn?: string | null;
  doctorQualifications: string | null;
  doctorQualificationsBn?: string | null;
  doctorSpecialization: string | null;
  doctorSpecializationBn?: string | null;
  doctorRoom: string | null;
  doctorRoomBn?: string | null;
  doctorLocation?: string | null;
  doctorLocationBn?: string | null;
  doctorPhone?: string | null;
  encounterDiagnosis: string | null;
  encounterSymptoms: string | null;
  encounterAdvice: string | null;
  encounterNotes: string | null;
  encounterFollowUpDate: string | null;
};

export type PadDoctorInfo = {
  doctorId?: string | null;
  code?: string | null;
  name: string;
  nameBn?: string | null;
  designation?: string | null;
  designationBn?: string | null;
  qualifications: string | null;
  qualificationsBn?: string | null;
  specialization: string | null;
  specializationBn?: string | null;
  roomLabel: string | null;
  roomLabelBn?: string | null;
  location?: string | null;
  locationBn?: string | null;
  phone?: string | null;
  visitingHours?: string | null;
  prescriptionTemplate?: string | null;
  logoUrl?: string | null;
};

export type PadPatientInfo = {
  id: string;
  name: string;
  code: string;
  gender: string | null;
  dobIso: string | null;
  bloodGroup: string | null;
  allergies: string | null;
  address?: string | null;
};

export type PadInitialPrescription = {
  id: string;
  code: string;
  status: "DRAFT" | "SIGNED" | "VOIDED";
  version: number;
  appointmentId: string;
  symptoms: string | null;
  diagnosis: string | null;
  notes: string | null;
  advice: string | null;
  lifestyleAdvice: string | null;
  dietAdvice: string | null;
  exerciseAdvice: string | null;
  investigationAdvice: string | null;
  templateKey?: string | null;
  followUpDate: string | null;
  items: Array<{
    medicineName: string;
    genericName: string | null;
    strength: string | null;
    dose: string;
    route: string | null;
    frequency: string;
    duration: string;
    quantity: string | null;
    instructions: string | null;
  }>;
};

export function parseClinicalNotesVitals(raw: string | null | undefined): {
  bp: string;
  pulse: string;
  temp: string;
  spo2: string;
  extraNotes: string;
} {
  if (!raw?.trim()) return { bp: "", pulse: "", temp: "", spo2: "", extraNotes: "" };
  const lines = raw.split(/\r?\n/);
  let bp = "";
  let pulse = "";
  let temp = "";
  let spo2 = "";
  const extra: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^O\/E:/i.test(trimmed)) {
      const bpMatch = trimmed.match(/BP:\s*([^·]+)/i);
      const pulseMatch = trimmed.match(/Pulse:\s*([^·]+)/i);
      const tempMatch = trimmed.match(/Temp:\s*([^·]+)/i);
      const spo2Match = trimmed.match(/SpO[2₂]:\s*([^·]+)/i);
      if (bpMatch) bp = bpMatch[1].trim();
      if (pulseMatch) pulse = pulseMatch[1].trim();
      if (tempMatch) temp = tempMatch[1].trim();
      if (spo2Match) spo2 = spo2Match[1].trim();
    } else if (trimmed) {
      extra.push(line);
    }
  }

  return { bp, pulse, temp, spo2, extraNotes: extra.join("\n") };
}

type PadMedicineRow = {
  uid: string;
  medicineName: string;
  genericName: string;
  strength: string;
  dose: string;
  route: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
};

type ClinicalTemplate = {
  key: string;
  label: string;
  complaints: string[];
  examinations?: string;
  diagnosis: string;
  investigations: string[];
  advice: string;
};

const MAX_MEDICINES = 12;

const CLINICAL_TEMPLATES: ClinicalTemplate[] = [
  {
    key: "ortho-back-pain",
    label: "Ortho / Back Pain",
    complaints: ["pain on Hip Left With radiation"],
    examinations: "SLR\nRt-full\nLt-40",
    diagnosis: "Radiculopathy",
    investigations: [
      "X-Ray L/S Spine B/V",
      "X-Ray Pelvis including both Hip",
      "CBC",
      "S. Creatinine",
      "RBS",
      "CRP (Qualitative/Quantitative)",
    ],
    advice:
      "হাঁটু ভাঁজ করে কাজ করবেন না\nহাই কমোড বা চেয়ার কমোড ব্যবহার করবেন\nনামাজ চেয়ারে বসে পড়বেন\nঅনেকক্ষণ ঘাড় নিচু করে কাজ করবেন না\nঝুঁকে কাপড় কাঁচা, ঘর ঝাড়ু দেয়া, পানির কলশ/বালতি তোলা নিষেধ",
  },
  {
    key: "viral-fever",
    label: "Viral Fever",
    complaints: ["High-grade fever (3 days)", "Body ache & generalized weakness"],
    diagnosis: "Acute Viral Pyrexia",
    investigations: ["CBC with ESR (Morning sample)", "Dengue NS1 Ag (Urgent)"],
    advice: "প্রচুর পানি ও তরল খাবার খাবেন\nপূর্ণ বিশ্রাম নিন ও নিয়মিত তাপমাত্রা মাপুন",
  },
  {
    key: "gerd",
    label: "GERD / Acidity",
    complaints: ["Epigastric burning sensation", "Acid reflux after meals"],
    diagnosis: "Acid Peptic Disease (GERD)",
    investigations: ["H. Pylori Antigen (If symptoms persist)"],
    advice: "তৈলাক্ত ও অতিরিক্ত ঝাল খাবার পরিহার করুন\nখাওয়ার পরপরই শুয়ে পড়বেন না",
  },
  {
    key: "asthma",
    label: "Allergic Asthma",
    complaints: ["Dry cough (worse at night)", "Mild chest tightness & wheezing"],
    diagnosis: "Mild Persistent Allergic Asthma",
    investigations: ["Chest X-Ray P/A View"],
    advice: "ধুলোবালি ও ঠান্ডা পরিবেশ এড়িয়ে চলুন\nইনহেলার নিয়মমতো ব্যবহার করবেন",
  },
  {
    key: "htn",
    label: "Hypertension",
    complaints: ["Occipital headache", "Occasional dizziness"],
    diagnosis: "Essential Hypertension (Follow-up)",
    investigations: ["Lipid Profile (Fasting 12h)", "S. Creatinine", "ECG"],
    advice: "কাঁচা লবণ ও চর্বিযুক্ত খাবার পরিহার করুন\nদৈনিক ৩০ মিনিট হাঁটুন ও নিয়মিত BP চেক করুন",
  },
  {
    key: "uri",
    label: "URI / Cough",
    complaints: ["Sore throat & nasal congestion", "Productive cough"],
    diagnosis: "Upper Respiratory Tract Infection",
    investigations: ["CBC with ESR"],
    advice: "কুসুম গরম পানি দিয়ে গার্গল করুন\nপ্রচুর পানি ও তরল খাবার খাবেন",
  },
];

const COMPLAINT_PRESETS = [
  "Fever",
  "Cough",
  "Headache",
  "Back / Hip Pain",
  "Weakness",
  "Sore Throat",
  "Acidity",
  "Body Ache",
];

const INVESTIGATION_PRESETS = [
  "CBC",
  "S. Creatinine",
  "RBS",
  "CRP",
  "HbA1c",
  "X-Ray L/S Spine B/V",
  "Lipid Profile",
  "Chest X-Ray",
  "ECG",
  "Urine R/E",
];

const ADVICE_PRESETS = [
  "প্রচুর পানি ও তরল খাবার খাবেন",
  "পূর্ণ বিশ্রাম নিন",
  "হাঁটু ভাঁজ করে কাজ করবেন না",
  "নামাজ চেয়ারে বসে পড়বেন",
  "ধূমপান ও তৈলাক্ত খাবার পরিহার করুন",
  "Drink plenty of fluids",
];

const SCHEDULE_PRESETS = ["১ + ০ + ১ টি", "১ + ১ + ১ টি", "০ + ০ + ১ টি", "১ + ০ + ০ টি", "০ + ১ + ০ টি"] as const;

const TIMING_OPTIONS = [
  "খাওয়ার পরে",
  "খাওয়ার আগে",
  "খাবারের সাথে",
  "রাতে ঘুমানোর আগে",
  "প্রয়োজনে (SOS)",
  "After meal",
  "Before meal",
  "With meal",
  "At bedtime",
  "SOS (As needed)",
] as const;

const IGNORED_ALLERGY_TOKENS = new Set([
  "",
  "none",
  "nil",
  "n/a",
  "na",
  "no",
  "no known allergies",
  "no known drug allergies",
]);

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

function toBanglaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);
}

function toAsciiDigits(value: string): string {
  return value.replace(/[০-৯]/g, (digit) => {
    const idx = BN_DIGITS.indexOf(digit);
    return idx >= 0 ? String(idx) : digit;
  });
}

function formatMedicineStrength(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) return `${trimmed}mg`;
  return trimmed;
}

function randomDigits(length: number): string {
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const arr = new Uint32Array(length);
    globalThis.crypto.getRandomValues(arr);
    return Array.from(arr, (n) => String(n % 10)).join("");
  }
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += String(Math.floor(Math.random() * 10));
  }
  return out;
}

function generateWalkInPatientId(): string {
  return `HLP-${randomDigits(8)}`;
}

function generateWalkInRefNo(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `HL-RX-${y}${m}${d}-${randomDigits(4)}`;
}

function computeAgeLabel(dobIso: string | null | undefined): string {
  if (!dobIso) return "";
  const birth = new Date(dobIso);
  if (Number.isNaN(birth.getTime())) return "";
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0) return "";
  return months > 0 ? `${years} Y ${months} M` : `${years} Y`;
}

function estimateQuantity(frequency: string, duration: string): string {
  const asciiDuration = toAsciiDigits(duration);
  const daysMatch = asciiDuration.match(/(\d+)/);
  const multiplier = /মাস|month/i.test(asciiDuration)
    ? 30
    : /সপ্তাহ|week/i.test(asciiDuration)
      ? 7
      : 1;
  const days = daysMatch ? Math.max(1, (Number.parseInt(daysMatch[1], 10) || 1) * multiplier) : 7;
  const asciiFreq = toAsciiDigits(frequency);
  const dosesPerDay = asciiFreq.includes("+")
    ? Math.max(
        1,
        Math.ceil(
          asciiFreq
            .split("+")
            .map((part) => Number.parseFloat(part.trim()) || 0)
            .reduce((sum, num) => sum + num, 0),
        ),
      )
    : 2;
  return `${days * dosesPerDay} pcs`;
}

function detectAllergyConflicts(allergiesRaw: string, medicineNames: string[]): string[] {
  const normalized = allergiesRaw.trim().toLowerCase();
  if (IGNORED_ALLERGY_TOKENS.has(normalized)) return [];
  const tokens = normalized
    .split(/[,;/\n]+/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 3 && !IGNORED_ALLERGY_TOKENS.has(item));
  if (!tokens.length) return [];
  const haystack = medicineNames.join(" ").toLowerCase();
  return tokens.filter((token) => haystack.includes(token));
}

function appendLine(current: string, addition: string): string {
  const clean = addition.trim();
  if (!clean) return current;
  if (!current.trim()) return clean;
  if (current.includes(clean)) return current;
  return `${current.trim()}\n${clean}`;
}

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function futureDateIso(days: number): string {
  const target = new Date();
  target.setDate(target.getDate() + days);
  return target.toISOString().slice(0, 10);
}

function formatSlashDate(isoDate: string): string {
  if (!isoDate) return "";
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatTodaySlash(fallback: string): string {
  const parsed = new Date(fallback);
  if (!Number.isNaN(parsed.getTime())) {
    const day = String(parsed.getDate()).padStart(2, "0");
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const year = parsed.getFullYear();
    return `${day}/${month}/${year}`;
  }
  return fallback;
}

function computeFollowUpDays(isoDate: string): number | null {
  if (!isoDate) return null;
  const target = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diff = Math.round((target.getTime() - startToday.getTime()) / (1000 * 60 * 60 * 24));
  return diff >= 0 ? diff : null;
}

function buildBanglaDoctorName(doctor: PadDoctorInfo): string {
  if (doctor.nameBn?.trim()) return doctor.nameBn.trim();
  return doctor.name.trim();
}

function buildBanglaHeaderLines(doctor: PadDoctorInfo): string {
  return [
    doctor.qualificationsBn || doctor.qualifications || "এমবিবিএস, বিসিএস (স্বাস্থ্য)",
    doctor.specializationBn || doctor.specialization || "কনসালটেন্ট ও বিশেষজ্ঞ চিকিৎসক",
    doctor.designationBn || doctor.designation || "",
    doctor.locationBn || doctor.location || "হলি লাইফ ইন্টিগ্রেটেড ওয়েলনেস ও হেলথকেয়ার",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildEnglishHeaderLines(doctor: PadDoctorInfo): string {
  return [
    doctor.qualifications || "MBBS, Lifestyle & Preventive Medicine",
    doctor.specialization || "Holy Life Consultant",
    doctor.location || (doctor.roomLabel ? `Holy Life Clinic · ${doctor.roomLabel}` : "Holy Life Integrated Wellness & Healthcare"),
    doctor.code ? `Reg- No: ${doctor.code}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildChamberLines(doctor: PadDoctorInfo): string {
  const location = doctor.locationBn || doctor.location || "হলি লাইফ ইন্টিগ্রেটেড ওয়েলনেস ও হেলথকেয়ার";
  const room = doctor.roomLabelBn || doctor.roomLabel;
  return [location, room ? `রুম: ${room}` : ""].filter(Boolean).join("\n");
}

function emptyMedicine(uid: string): PadMedicineRow {
  return {
    uid,
    medicineName: "",
    genericName: "",
    strength: "",
    dose: "1 tablet",
    route: "Oral",
    frequency: "১ + ০ + ১ টি",
    duration: "১৪ দিন",
    quantity: "28 pcs",
    instructions: "খাওয়ার পরে",
  };
}

function formatPadAppointmentStatus(status: string | undefined): string {
  switch (status) {
    case "CHECKED_IN":
      return "Checked in";
    case "IN_CONSULTATION":
      return "In consultation";
    case "COMPLETED":
      return "Completed";
    case "CONFIRMED":
      return "Confirmed · auto check-in";
    case "PENDING":
      return "Pending · auto check-in";
    default:
      return status ? status.replaceAll("_", " ") : "";
  }
}

function doctorInfoFromAppointment(appt: PadAppointmentOption): PadDoctorInfo {
  return {
    code: appt.doctorCode ?? null,
    name: appt.doctorName,
    nameBn: appt.doctorNameBn ?? null,
    designation: appt.doctorDesignation ?? null,
    designationBn: appt.doctorDesignationBn ?? null,
    qualifications: appt.doctorQualifications,
    qualificationsBn: appt.doctorQualificationsBn ?? null,
    specialization: appt.doctorSpecialization,
    specializationBn: appt.doctorSpecializationBn ?? null,
    roomLabel: appt.doctorRoom,
    roomLabelBn: appt.doctorRoomBn ?? null,
    location: appt.doctorLocation ?? null,
    locationBn: appt.doctorLocationBn ?? null,
    phone: appt.doctorPhone ?? null,
  };
}

function TemplateLayoutThumbnail({
  templateKey,
}: {
  templateKey: PrescriptionTemplateKey;
}) {
  if (templateKey === "CLINICAL_BLUE") {
    return (
      <svg aria-hidden="true" className="rx-pad-template-thumb" viewBox="0 0 40 50">
        <rect fill="#ffffff" height="48" rx="3" stroke="#bdd4e6" strokeWidth="1" width="38" x="1" y="1" />
        <rect fill="#0a2540" height="12" rx="2" width="38" x="1" y="1" />
        <rect fill="#ffffff" height="7" rx="1.5" width="7" x="4" y="3.5" />
        <rect fill="#bae6fd" height="2" rx="1" width="14" x="14" y="4.5" />
        <rect fill="#7dd3fc" height="1.5" rx="0.75" width="10" x="14" y="8" />
        <rect fill="#e0f2fe" height="5" rx="1" width="34" x="3" y="15" />
        <rect fill="#f0f7fc" height="20" rx="1" width="11" x="26" y="22" />
        <rect fill="#0284c7" height="4.5" rx="1" width="19" x="4" y="23" />
        <rect fill="#bae6fd" height="4.5" rx="1" width="19" x="4" y="29.5" />
        <rect fill="#dbeafe" height="4.5" rx="1" width="19" x="4" y="36" />
        <rect fill="#0a2540" height="5" rx="1" width="38" x="1" y="44" />
      </svg>
    );
  }
  if (templateKey === "COMPACT_CLINIC") {
    return (
      <svg aria-hidden="true" className="rx-pad-template-thumb" viewBox="0 0 40 50">
        <rect fill="#ffffff" height="48" rx="3" stroke="#b9d4d4" strokeWidth="1" width="38" x="1" y="1" />
        <rect fill="#0f3d47" height="12" width="11" x="1" y="1" />
        <rect fill="#ffffff" height="5" rx="1" width="5" x="4" y="4.5" />
        <rect fill="#e6f2f2" height="12" width="27" x="12" y="1" />
        <rect fill="#0f3d47" height="2" rx="1" width="16" x="15" y="4.5" />
        <rect fill="#0d9488" height="1.5" rx="0.75" width="11" x="15" y="8" />
        <line stroke="#0f3d47" strokeWidth="1" x1="1" x2="39" y1="15" y2="15" />
        <rect fill="#f2f8f8" height="3" width="38" x="1" y="15" />
        <rect fill="#e3f0f0" height="7" rx="1" stroke="#b9d4d4" strokeWidth="0.6" width="11" x="3" y="20" />
        <rect fill="#e3f0f0" height="7" rx="1" stroke="#b9d4d4" strokeWidth="0.6" width="11" x="3" y="29" />
        <rect fill="#e3f0f0" height="5" rx="1" stroke="#b9d4d4" strokeWidth="0.6" width="11" x="3" y="38" />
        <rect fill="#ffffff" height="5" rx="1" stroke="#b9d4d4" strokeWidth="0.7" width="20" x="16.5" y="20" />
        <rect fill="#f4f9f9" height="5" rx="1" stroke="#b9d4d4" strokeWidth="0.7" width="20" x="16.5" y="27" />
        <rect fill="#ffffff" height="5" rx="1" stroke="#b9d4d4" strokeWidth="0.7" width="20" x="16.5" y="34" />
        <line stroke="#0f3d47" strokeWidth="1" x1="1" x2="39" y1="44" y2="44" />
        <line stroke="#b9d4d4" strokeWidth="0.8" x1="25" x2="25" y1="44" y2="49" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" className="rx-pad-template-thumb" viewBox="0 0 40 50">
      <rect fill="#ffffff" height="48" rx="3" stroke="#cbd5e1" strokeWidth="1" width="38" x="1" y="1" />
      <rect fill="#14593c" height="2" rx="1" width="10" x="3.5" y="5" />
      <rect fill="none" height="8" rx="1.5" stroke="#14593c" strokeWidth="1" width="8" x="16" y="4" />
      <rect fill="#14593c" height="2" rx="1" width="10" x="26.5" y="5" />
      <line stroke="#14593c" strokeWidth="1" x1="3" x2="37" y1="15" y2="15" />
      <line stroke="#14593c" strokeWidth="1" x1="3" x2="37" y1="19" y2="19" />
      <line stroke="#14593c" strokeWidth="1" x1="14" x2="14" y1="19" y2="44" />
      <rect fill="#cbd5e1" height="2" rx="1" width="8" x="4" y="22" />
      <rect fill="#cbd5e1" height="2" rx="1" width="7" x="4" y="27" />
      <rect fill="#14593c" height="2.2" rx="1" width="6" x="17" y="22" />
      <line stroke="#cbd5e1" strokeWidth="1.2" x1="17" x2="35" y1="28" y2="28" />
      <line stroke="#cbd5e1" strokeWidth="1.2" x1="17" x2="35" y1="33" y2="33" />
      <line stroke="#cbd5e1" strokeWidth="1.2" x1="17" x2="29" y1="38" y2="38" />
      <line stroke="#14593c" strokeWidth="1" x1="3" x2="37" y1="44" y2="44" />
    </svg>
  );
}

export function DoctorPrescriptionPad({
  library,
  appointments,
  defaultDoctor,
  defaultPatient,
  todayLabel,
  canCreatePrescription,
  initialAppointmentId,
  returnTo,
  sidebarMeta,
  title,
  mode = "create",
  formAction,
  submitLabel,
  initialPrescription,
  sidebarAfterActions,
}: {
  library: PrescriptionFormLibrary;
  appointments: PadAppointmentOption[];
  defaultDoctor: PadDoctorInfo;
  defaultPatient?: PadPatientInfo;
  todayLabel: string;
  canCreatePrescription: boolean;
  initialAppointmentId?: string;
  returnTo?: string;
  sidebarMeta?: ReactNode;
  title?: string;
  mode?: "create" | "edit" | "view";
  formAction?: string;
  submitLabel?: string;
  initialPrescription?: PadInitialPrescription;
  sidebarAfterActions?: ReactNode;
}) {
  const counterRef = useRef(1);
  const nextUid = (prefix: string) => {
    counterRef.current += 1;
    return `${prefix}-${counterRef.current}`;
  };

  const isViewOnly = mode === "view";
  const isLockedVisit = mode === "edit" || mode === "view";
  const formId = `rx-pad-form-${initialPrescription?.id ?? "create"}`;
  const resolvedFormAction = formAction ?? "/api/admin/healthcare/prescriptions";

  const initialAppointment =
    appointments.find(
      (item) => item.id === (initialPrescription?.appointmentId ?? initialAppointmentId),
    ) ??
    appointments[0] ??
    null;

  const parsedInitialNotes = useMemo(
    () =>
      parseClinicalNotesVitals(
        initialPrescription ? initialPrescription.notes : initialAppointment?.encounterNotes,
      ),
    [initialPrescription, initialAppointment?.encounterNotes],
  );

  const initialDoctor = initialAppointment
    ? {
        ...doctorInfoFromAppointment(initialAppointment),
        visitingHours: defaultDoctor.visitingHours ?? null,
      }
    : defaultDoctor;

  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string>(
    initialAppointment?.id ?? "",
  );
  const selectedAppointment = useMemo(
    () => appointments.find((item) => item.id === selectedAppointmentId) ?? null,
    [appointments, selectedAppointmentId],
  );

  // Mode toggle, active preset & quick-add chip tab
  const [previewMode, setPreviewMode] = useState<boolean>(isViewOnly);
  const [publishOnSubmit, setPublishOnSubmit] = useState<boolean>(true);
  const [templateKey, setTemplateKey] = useState<PrescriptionTemplateKey>(() =>
    normalizePrescriptionTemplate(
      initialPrescription?.templateKey ?? defaultDoctor.prescriptionTemplate,
    ),
  );
  const [templateSaveNotice, setTemplateSaveNotice] = useState<string | null>(null);
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(
    defaultDoctor.logoUrl ?? null,
  );
  const [logoStatus, setLogoStatus] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [activePresetKey, setActivePresetKey] = useState<string | null>(null);
  const [quickTab, setQuickTab] = useState<"complaints" | "tests" | "advice">("complaints");

  function handleSelectTemplate(nextKey: PrescriptionTemplateKey) {
    setTemplateKey(nextKey);
    if (isViewOnly) return;
    setTemplateSaveNotice("Saving…");
    void fetch("/api/admin/healthcare/prescriptions/template-preference", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateKey: nextKey }),
    })
      .then((res) => {
        setTemplateSaveNotice(res.ok ? "Saved as default" : null);
      })
      .catch(() => {
        setTemplateSaveNotice(null);
      });
  }

  async function handleLogoFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setLogoStatus("Max 2 MB PNG/JPG/WEBP");
      return;
    }
    setLogoUploading(true);
    setLogoStatus("Uploading…");
    try {
      const data = new FormData();
      data.append("logoFile", file);
      if (defaultDoctor.doctorId) data.append("doctorId", defaultDoctor.doctorId);
      const res = await fetch("/api/admin/healthcare/prescriptions/logo", {
        method: "POST",
        body: data,
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        logoUrl?: string | null;
        error?: string;
      };
      if (!res.ok || !json.logoUrl) {
        setLogoStatus(json.error ?? "Upload failed");
        return;
      }
      setCustomLogoUrl(json.logoUrl);
      setLogoStatus("Logo saved");
    } catch {
      setLogoStatus("Upload failed");
    } finally {
      setLogoUploading(false);
    }
  }

  async function handleResetLogo() {
    setLogoUploading(true);
    setLogoStatus("Resetting…");
    try {
      const data = new FormData();
      data.append("remove", "on");
      if (defaultDoctor.doctorId) data.append("doctorId", defaultDoctor.doctorId);
      const res = await fetch("/api/admin/healthcare/prescriptions/logo", {
        method: "POST",
        body: data,
      });
      if (!res.ok) {
        setLogoStatus("Reset failed");
        return;
      }
      setCustomLogoUrl(null);
      setLogoStatus("Default restored");
    } catch {
      setLogoStatus("Reset failed");
    } finally {
      setLogoUploading(false);
    }
  }

  // Editable bilingual letterhead
  const [doctorNameBn, setDoctorNameBn] = useState<string>(buildBanglaDoctorName(initialDoctor));
  const [doctorBanglaLines, setDoctorBanglaLines] = useState<string>(() =>
    buildBanglaHeaderLines(initialDoctor),
  );
  const [doctorTitle, setDoctorTitle] = useState<string>(initialDoctor.name);
  const [doctorHeaderLines, setDoctorHeaderLines] = useState<string>(() =>
    buildEnglishHeaderLines(initialDoctor),
  );

  // Patient strip
  const [dateText, setDateText] = useState<string>(() =>
    formatTodaySlash(initialAppointment?.appointmentDateLabel ?? todayLabel),
  );
  const [referenceNo, setReferenceNo] = useState<string>(
    initialPrescription?.code ?? initialAppointment?.code ?? defaultPatient?.code ?? "",
  );
  const [patientNameText, setPatientNameText] = useState<string>(
    initialAppointment?.patientName ?? defaultPatient?.name ?? "",
  );
  const [patientCodeText, setPatientCodeText] = useState<string>(
    initialAppointment?.patientCode ?? defaultPatient?.code ?? "",
  );
  const [patientAddressText, setPatientAddressText] = useState<string>(
    initialAppointment?.patientAddress ?? defaultPatient?.address ?? "",
  );
  const [patientGenderText, setPatientGenderText] = useState<string>(
    initialAppointment?.patientGender ?? defaultPatient?.gender ?? "",
  );
  const [patientAgeText, setPatientAgeText] = useState<string>(
    computeAgeLabel(initialAppointment?.patientDobIso ?? defaultPatient?.dobIso),
  );
  const [patientBloodText, setPatientBloodText] = useState<string>(
    initialAppointment?.patientBloodGroup ?? defaultPatient?.bloodGroup ?? "",
  );

  // Left clinical column state
  const [complaintsText, setComplaintsText] = useState<string>(
    initialPrescription?.symptoms ?? initialAppointment?.encounterSymptoms ?? "",
  );
  const [vitalsBp, setVitalsBp] = useState<string>(() => parsedInitialNotes.bp);
  const [vitalsPulse, setVitalsPulse] = useState<string>(() => parsedInitialNotes.pulse);
  const [vitalsTemp, setVitalsTemp] = useState<string>(() => parsedInitialNotes.temp);
  const [vitalsSpo2, setVitalsSpo2] = useState<string>(() => parsedInitialNotes.spo2);
  const [clinicalExtraNotes, setClinicalExtraNotes] = useState<string>(
    () => parsedInitialNotes.extraNotes,
  );
  const [diagnosis, setDiagnosis] = useState<string>(
    initialPrescription?.diagnosis ?? initialAppointment?.encounterDiagnosis ?? "",
  );
  const [investigationAdvice, setInvestigationAdvice] = useState<string>(
    initialPrescription?.investigationAdvice ?? "",
  );

  // Right Rx column state
  const [quickMedSearch, setQuickMedSearch] = useState<string>("");
  const [medRows, setMedRows] = useState<PadMedicineRow[]>(() =>
    initialPrescription && initialPrescription.items.length > 0
      ? initialPrescription.items.map((item, idx) => ({
          uid: `init-med-${idx + 1}`,
          medicineName: item.medicineName,
          genericName: item.genericName ?? "",
          strength: item.strength ?? "",
          dose: item.dose || "1 tablet",
          route: item.route ?? "Oral",
          frequency: item.frequency || "১ + ০ + ১ টি",
          duration: item.duration || "১৪ দিন",
          quantity: item.quantity ?? estimateQuantity(item.frequency || "১ + ০ + ১ টি", item.duration || "১৪ দিন"),
          instructions: item.instructions ?? "",
        }))
      : [emptyMedicine("med-1")],
  );
  const [advice, setAdvice] = useState<string>(
    initialPrescription?.advice ?? initialAppointment?.encounterAdvice ?? "",
  );
  const [lifestyleAdvice, setLifestyleAdvice] = useState<string>(
    initialPrescription?.lifestyleAdvice ?? "",
  );
  const [dietAdvice, setDietAdvice] = useState<string>(initialPrescription?.dietAdvice ?? "");
  const [exerciseAdvice, setExerciseAdvice] = useState<string>(
    initialPrescription?.exerciseAdvice ?? "",
  );
  const [followUpDate, setFollowUpDate] = useState<string>(
    initialPrescription?.followUpDate ?? initialAppointment?.encounterFollowUpDate ?? "",
  );

  // Bottom chamber footer
  const [chamberInfoText, setChamberInfoText] = useState<string>(() =>
    buildChamberLines(initialDoctor),
  );
  const [serialPhoneText, setSerialPhoneText] = useState<string>(
    initialDoctor.phone ?? "",
  );
  const [visitingHoursText, setVisitingHoursText] = useState<string>(
    initialDoctor.visitingHours ?? "বিকাল ৩টা – রাত ৯টা",
  );

  const [isPrintingTarget, setIsPrintingTarget] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const sheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialPrescription || selectedAppointmentId || defaultPatient || patientCodeText) return;
    const timer = window.setTimeout(() => {
      setPatientCodeText(generateWalkInPatientId());
      setReferenceNo(generateWalkInRefNo());
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialPrescription, selectedAppointmentId, defaultPatient, patientCodeText]);

  function regenerateWalkInId() {
    setPatientCodeText(generateWalkInPatientId());
    setReferenceNo(generateWalkInRefNo());
  }

  function applyDoctorInfo(doc: PadDoctorInfo) {
    setDoctorNameBn(buildBanglaDoctorName(doc));
    setDoctorBanglaLines(buildBanglaHeaderLines(doc));
    setDoctorTitle(doc.name);
    setDoctorHeaderLines(buildEnglishHeaderLines(doc));
    setChamberInfoText(buildChamberLines(doc));
    setSerialPhoneText(doc.phone ?? "");
    if (doc.visitingHours) setVisitingHoursText(doc.visitingHours);
  }

  function handleSelectAppointment(nextId: string) {
    setSelectedAppointmentId(nextId);
    const appt = appointments.find((item) => item.id === nextId);
    if (!appt) {
      applyDoctorInfo(defaultDoctor);
      setDateText(formatTodaySlash(todayLabel));
      if (defaultPatient) {
        setReferenceNo(defaultPatient.code);
        setPatientNameText(defaultPatient.name);
        setPatientCodeText(defaultPatient.code);
        setPatientAddressText(defaultPatient.address ?? "");
        setPatientGenderText(defaultPatient.gender ?? "");
        setPatientAgeText(computeAgeLabel(defaultPatient.dobIso));
        setPatientBloodText(defaultPatient.bloodGroup ?? "");
      } else {
        setReferenceNo(generateWalkInRefNo());
        setPatientCodeText(generateWalkInPatientId());
        setPatientNameText("");
        setPatientAddressText("");
        setPatientGenderText("");
        setPatientAgeText("");
        setPatientBloodText("");
      }
      return;
    }
    applyDoctorInfo({
      ...doctorInfoFromAppointment(appt),
      visitingHours: defaultDoctor.visitingHours ?? visitingHoursText,
    });
    setDateText(formatTodaySlash(appt.appointmentDateLabel));
    setReferenceNo(appt.code);
    setPatientNameText(appt.patientName);
    setPatientCodeText(appt.patientCode);
    setPatientAddressText(appt.patientAddress ?? "");
    setPatientGenderText(appt.patientGender ?? "");
    setPatientAgeText(computeAgeLabel(appt.patientDobIso));
    setPatientBloodText(appt.patientBloodGroup ?? "");
    if (appt.encounterSymptoms) setComplaintsText(appt.encounterSymptoms);
    if (appt.encounterDiagnosis) setDiagnosis(appt.encounterDiagnosis);
    if (appt.encounterAdvice) setAdvice(appt.encounterAdvice);
    if (appt.encounterNotes) setClinicalExtraNotes(appt.encounterNotes);
    if (appt.encounterFollowUpDate) setFollowUpDate(appt.encounterFollowUpDate);
  }

  function applyClinicalTemplate(tpl: ClinicalTemplate) {
    setActivePresetKey(tpl.key);
    setComplaintsText(tpl.complaints.join("\n"));
    if (tpl.examinations) setClinicalExtraNotes(tpl.examinations);
    setDiagnosis(tpl.diagnosis);
    setInvestigationAdvice(tpl.investigations.join("\n"));
    setAdvice(tpl.advice);
  }

  const quickMedMatches = useMemo(() => {
    const q = quickMedSearch.trim().toLowerCase();
    if (!q) return [];
    return library.medicines
      .filter((item) =>
        `${item.name} ${item.genericName ?? ""} ${item.strength ?? ""} ${item.dosageForm ?? ""}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 8);
  }, [library.medicines, quickMedSearch]);

  function addCatalogMedicine(med: PrescriptionFormLibrary["medicines"][number]) {
    setMedRows((prev) => {
      if (prev.length >= MAX_MEDICINES && prev.every((row) => row.medicineName.trim())) {
        return prev;
      }
      const nextRow: PadMedicineRow = {
        uid: nextUid("med"),
        medicineName: med.name,
        genericName: med.genericName ?? "",
        strength: med.strength ?? "",
        dose: "1 tablet",
        route: med.route ?? "Oral",
        frequency: "১ + ০ + ১ টি",
        duration: "১৪ দিন",
        quantity: "28 pcs",
        instructions: "খাওয়ার পরে",
      };
      const blankIdx = prev.findIndex((row) => !row.medicineName.trim());
      if (blankIdx >= 0) {
        return prev.map((row, index) => (index === blankIdx ? nextRow : row));
      }
      return [...prev, nextRow];
    });
    setQuickMedSearch("");
  }

  function addMedicineTemplate(templateId: string) {
    const tpl = library.medicineTemplates.find((item) => item.id === templateId);
    if (!tpl) return;
    setMedRows((prev) => {
      if (prev.length >= MAX_MEDICINES && prev.every((row) => row.medicineName.trim())) {
        return prev;
      }
      const nextRow: PadMedicineRow = {
        uid: nextUid("med"),
        medicineName: tpl.medicineName,
        genericName: tpl.genericName ?? "",
        strength: tpl.strength ?? "",
        dose: tpl.dose,
        route: tpl.route ?? "Oral",
        frequency: tpl.frequency,
        duration: tpl.duration,
        quantity: tpl.quantity ?? estimateQuantity(tpl.frequency, tpl.duration),
        instructions: tpl.instructions ?? "",
      };
      const blankIdx = prev.findIndex((row) => !row.medicineName.trim());
      if (blankIdx >= 0) {
        return prev.map((row, index) => (index === blankIdx ? nextRow : row));
      }
      return [...prev, nextRow];
    });
  }

  function updateMedRow(uid: string, patch: Partial<PadMedicineRow>) {
    setMedRows((prev) =>
      prev.map((row) => {
        if (row.uid !== uid) return row;
        const next = { ...row, ...patch };
        if (("frequency" in patch || "duration" in patch) && !("quantity" in patch)) {
          next.quantity = estimateQuantity(next.frequency, next.duration);
        }
        return next;
      }),
    );
  }

  function removeMedRow(uid: string) {
    setMedRows((prev) =>
      prev.length > 1 ? prev.filter((row) => row.uid !== uid) : [emptyMedicine(nextUid("med"))],
    );
  }

  function applyAdviceTemplate(templateId: string) {
    const tpl = library.adviceTemplates.find((item) => item.id === templateId);
    if (!tpl) return;
    if (tpl.kind === "LIFESTYLE") setLifestyleAdvice((curr) => appendLine(curr, tpl.content));
    else if (tpl.kind === "DIET") setDietAdvice((curr) => appendLine(curr, tpl.content));
    else if (tpl.kind === "EXERCISE") setExerciseAdvice((curr) => appendLine(curr, tpl.content));
    else setAdvice((curr) => appendLine(curr, tpl.content));
  }

  function applyInvestigationTemplate(templateId: string) {
    const tpl = library.investigationTemplates.find((item) => item.id === templateId);
    if (!tpl) return;
    setInvestigationAdvice((curr) => appendLine(curr, tpl.content));
  }

  function handlePrintPad() {
    setIsPrintingTarget(true);
    document.body.classList.add("is-printing-rx-pad");
    const cleanup = () => {
      document.body.classList.remove("is-printing-rx-pad");
      setIsPrintingTarget(false);
    };
    window.addEventListener("afterprint", cleanup, { once: true });
    window.requestAnimationFrame(() => {
      window.print();
      window.setTimeout(cleanup, 1500);
    });
  }

  const rawAllergies =
    (selectedAppointment?.patientAllergies ?? defaultPatient?.allergies)?.trim() ?? "";
  const allergyConflicts = useMemo(
    () =>
      detectAllergyConflicts(
        rawAllergies,
        medRows.map((row) => `${row.medicineName} ${row.genericName}`),
      ),
    [rawAllergies, medRows],
  );

  const combinedClinicalNotes = useMemo(() => {
    const vitalsParts = [
      vitalsBp.trim() ? `BP: ${vitalsBp.trim()}` : "",
      vitalsPulse.trim() ? `Pulse: ${vitalsPulse.trim()}` : "",
      vitalsTemp.trim() ? `Temp: ${vitalsTemp.trim()}` : "",
      vitalsSpo2.trim() ? `SpO2: ${vitalsSpo2.trim()}` : "",
    ].filter(Boolean);
    const vitalsLine = vitalsParts.length ? `O/E: ${vitalsParts.join(" · ")}` : "";
    return [vitalsLine, clinicalExtraNotes.trim()].filter(Boolean).join("\n");
  }, [vitalsBp, vitalsPulse, vitalsTemp, vitalsSpo2, clinicalExtraNotes]);

  const filledMedRows = useMemo(
    () => medRows.filter((row) => row.medicineName.trim().length >= 2),
    [medRows],
  );
  const hasShortMedicineName = useMemo(
    () =>
      medRows.some((row) => {
        const len = row.medicineName.trim().length;
        return len > 0 && len < 2;
      }),
    [medRows],
  );
  const filledMedicineCount = filledMedRows.length;
  const needsAutoCheckIn = Boolean(
    mode === "create" &&
      selectedAppointment &&
      (selectedAppointment.status === "CONFIRMED" || selectedAppointment.status === "PENDING"),
  );

  const complaintLines = useMemo(() => splitLines(complaintsText), [complaintsText]);
  const examinationLines = useMemo(() => {
    const vitals = [
      vitalsBp.trim() ? `BP: ${vitalsBp.trim()}` : "",
      vitalsPulse.trim() ? `Pulse: ${vitalsPulse.trim()}` : "",
      vitalsTemp.trim() ? `Temp: ${vitalsTemp.trim()}` : "",
      vitalsSpo2.trim() ? `SpO₂: ${vitalsSpo2.trim()}` : "",
    ].filter(Boolean);
    const extra = splitLines(clinicalExtraNotes);
    return [...(vitals.length ? [vitals.join(" · ")] : []), ...extra];
  }, [vitalsBp, vitalsPulse, vitalsTemp, vitalsSpo2, clinicalExtraNotes]);
  const diagnosisLines = useMemo(() => splitLines(diagnosis), [diagnosis]);
  const investigationLines = useMemo(
    () => splitLines(investigationAdvice),
    [investigationAdvice],
  );
  const adviceLines = useMemo(() => splitLines(advice), [advice]);

  const followUpDays = useMemo(() => computeFollowUpDays(followUpDate), [followUpDate]);
  const followUpSlash = formatSlashDate(followUpDate);
  const followUpSummaryBn = followUpDate
    ? `${followUpDays !== null ? `${toBanglaDigits(followUpDays)} দিন পর ` : ""}(${followUpSlash}):`
    : "নির্ধারিত তারিখ নেই";

  const previewMedicines =
    filledMedRows.length > 0 ? filledMedRows : medRows.filter((r) => r.medicineName.trim());

  return (
    <div
      className={`rx-pad-shell${isPrintingTarget ? " rx-pad-print-active" : ""}${
        previewMode ? " is-paper-preview" : ""
      }`}
    >
      {/* 2-Column Studio: Centered A4 Pad (form) | Right-Side Control Rail (sibling, zero nested forms) */}
      <div className="rx-pad-studio">
        <div className="rx-pad-main-stage">
          <form
            action={resolvedFormAction}
            className="rx-pad-form"
            id={formId}
            method="post"
            onSubmit={() => setIsSubmitting(true)}
          >
          <input name="appointmentId" type="hidden" value={selectedAppointment?.id ?? initialPrescription?.appointmentId ?? ""} />
          <input name="templateKey" type="hidden" value={templateKey} />
          <input name="autoCheckIn" type="hidden" value={needsAutoCheckIn ? "1" : ""} />
          <input name="publishToPatient" type="hidden" value={publishOnSubmit ? "1" : "0"} />
          {returnTo ? <input name="returnTo" type="hidden" value={returnTo} /> : null}
          <input name="symptoms" type="hidden" value={complaintsText} />
          <input name="clinicalNotes" type="hidden" value={combinedClinicalNotes} />
          <input name="lifestyleAdvice" type="hidden" value={lifestyleAdvice} />
          <input name="dietAdvice" type="hidden" value={dietAdvice} />
          <input name="exerciseAdvice" type="hidden" value={exerciseAdvice} />
          {previewMode ? (
            <>
              <input name="diagnosis" type="hidden" value={diagnosis} />
              <input name="investigationAdvice" type="hidden" value={investigationAdvice} />
              <input name="advice" type="hidden" value={advice} />
              <input name="followUpDate" type="hidden" value={followUpDate} />
            </>
          ) : null}
          {filledMedRows.map((row) => (
            <div hidden key={`submit-${row.uid}`}>
              <input name="medicineName" type="hidden" value={row.medicineName.trim()} />
              <input name="genericName" type="hidden" value={row.genericName.trim()} />
              <input name="strength" type="hidden" value={formatMedicineStrength(row.strength)} />
              <input name="dose" type="hidden" value={row.dose.trim() || "1 tablet"} />
              <input name="route" type="hidden" value={row.route.trim() || "Oral"} />
              <input name="frequency" type="hidden" value={row.frequency.trim() || "১ + ০ + ১ টি"} />
              <input name="duration" type="hidden" value={row.duration.trim() || "১৪ দিন"} />
              <input name="quantity" type="hidden" value={row.quantity.trim()} />
              <input name="instructions" type="hidden" value={row.instructions.trim()} />
            </div>
          ))}

          {/* Center Stage: Crisp White Bangladeshi A4 Stationery */}
          <div className="rx-pad-main-inner">
            {rawAllergies && !IGNORED_ALLERGY_TOKENS.has(rawAllergies.toLowerCase()) ? (
              <div
                className={`rx-pad-allergy-alert${allergyConflicts.length ? " is-conflict" : ""}`}
                role="alert"
              >
                <Icon name="shield" size={16} />
                <div>
                  <strong>
                    {allergyConflicts.length
                      ? `ALLERGY CONFLICT: ${allergyConflicts.join(", ")}`
                      : `Allergy Alert: ${rawAllergies}`}
                  </strong>
                  <span>
                    {allergyConflicts.length
                      ? `Matches recorded allergy (${rawAllergies}). Review before saving.`
                      : "Cross-check prescribed medicines against documented allergies."}
                  </span>
                </div>
              </div>
            ) : null}

            <div
              className={`rx-pad-sheet${isPrintingTarget ? " is-print-target" : ""}${
                previewMode ? " is-paper-preview" : ""
              }`}
              data-rx-template={templateKey}
              ref={sheetRef}
            >
              {/* 1. Three-Column Bilingual Clinic Letterhead */}
              <header className="rx-pad-letterhead">
                <div className="rx-pad-letterhead-bn">
                  {previewMode ? (
                    <>
                      <h2 className="rx-pad-doc-name-bn">{doctorNameBn}</h2>
                      <p className="rx-pad-doc-meta-bn">{doctorBanglaLines}</p>
                    </>
                  ) : (
                    <>
                      <input
                        aria-label="Doctor Bangla name on letterhead"
                        className="rx-pad-input-title rx-pad-doc-name-bn"
                        onChange={(event) => setDoctorNameBn(event.target.value)}
                        placeholder="ডাঃ ..."
                        type="text"
                        value={doctorNameBn}
                      />
                      <textarea
                        aria-label="Doctor Bangla qualifications and hospital lines"
                        className="rx-pad-textarea-meta rx-pad-doc-meta-bn"
                        onChange={(event) => setDoctorBanglaLines(event.target.value)}
                        rows={3}
                        value={doctorBanglaLines}
                      />
                    </>
                  )}
                </div>

                <div className="rx-pad-center-emblem" aria-label="Holy Life Clinic Emblem">
                  <div className="rx-pad-emblem-box">
                    {customLogoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        alt="Clinic logo"
                        className="rx-pad-custom-logo"
                        height={48}
                        src={customLogoUrl}
                        width={48}
                      />
                    ) : (
                      <HolyLifeMark size={48} title="Holy Life" />
                    )}
                    <span className="rx-pad-emblem-caption">HOLY LIFE</span>
                    {!isViewOnly && !previewMode ? (
                      <button
                        className="rx-pad-emblem-change-btn no-print"
                        onClick={() => logoInputRef.current?.click()}
                        title="Change prescription logo"
                        type="button"
                      >
                        Change
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="rx-pad-letterhead-en">
                  {previewMode ? (
                    <>
                      <h2 className="rx-pad-doc-name-en">{doctorTitle.toUpperCase()}</h2>
                      <p className="rx-pad-doc-meta-en">{doctorHeaderLines}</p>
                    </>
                  ) : (
                    <>
                      <input
                        aria-label="Doctor English name on letterhead"
                        className="rx-pad-input-title rx-pad-doc-name-en"
                        onChange={(event) => setDoctorTitle(event.target.value)}
                        placeholder="DR. ..."
                        type="text"
                        value={doctorTitle}
                      />
                      <textarea
                        aria-label="Doctor English qualifications and registration lines"
                        className="rx-pad-textarea-meta rx-pad-doc-meta-en"
                        onChange={(event) => setDoctorHeaderLines(event.target.value)}
                        rows={3}
                        value={doctorHeaderLines}
                      />
                    </>
                  )}
                </div>
              </header>

              {/* 2. Single-Row Horizontal Patient Strip */}
              <section aria-label="Patient strip" className="rx-pad-patient-strip">
                <label className="rx-pad-ps-field rx-pad-ps-name">
                  <span>নামঃ</span>
                  {previewMode ? (
                    <strong>{patientNameText || "—"}</strong>
                  ) : (
                    <input
                      onChange={(event) => setPatientNameText(event.target.value)}
                      placeholder="রোগীর নাম"
                      type="text"
                      value={patientNameText}
                    />
                  )}
                </label>
                <label className="rx-pad-ps-field rx-pad-ps-id">
                  <span>ID:</span>
                  {previewMode ? (
                    <strong>{patientCodeText || "—"}</strong>
                  ) : (
                    <input
                      onChange={(event) => setPatientCodeText(event.target.value)}
                      placeholder="HLP-..."
                      type="text"
                      value={patientCodeText}
                    />
                  )}
                </label>
                <label className="rx-pad-ps-field rx-pad-ps-address">
                  <span>ঠিকানাঃ</span>
                  {previewMode ? (
                    <strong>{patientAddressText || "—"}</strong>
                  ) : (
                    <input
                      onChange={(event) => setPatientAddressText(event.target.value)}
                      placeholder="ঠিকানা"
                      type="text"
                      value={patientAddressText}
                    />
                  )}
                </label>
                <label className="rx-pad-ps-field rx-pad-ps-age">
                  <span>বয়সঃ</span>
                  {previewMode ? (
                    <strong>{patientAgeText || "—"}</strong>
                  ) : (
                    <input
                      onChange={(event) => setPatientAgeText(event.target.value)}
                      placeholder="Age"
                      type="text"
                      value={patientAgeText}
                    />
                  )}
                </label>
                <label className="rx-pad-ps-field rx-pad-ps-date">
                  <span>তারিখঃ</span>
                  {previewMode ? (
                    <strong>{dateText || "—"}</strong>
                  ) : (
                    <input
                      onChange={(event) => setDateText(event.target.value)}
                      placeholder="DD/MM/YYYY"
                      type="text"
                      value={dateText}
                    />
                  )}
                </label>
              </section>

              {/* 3. Authentic 2-Column Prescription Body (32% Left | 68% Right) */}
              <div className="rx-pad-body-grid">
                {/* Left Clinical Column */}
                <aside className="rx-pad-col-left">
                  <section className="rx-pad-clinical-block">
                    <h4 className="rx-pad-section-heading">Chief Complaint</h4>
                    {!previewMode ? (
                      <textarea
                        aria-label="Chief complaints"
                        className="rx-pad-write-field no-print"
                        onChange={(event) => setComplaintsText(event.target.value)}
                        placeholder="Enter chief complaints..."
                        rows={2}
                        value={complaintsText}
                      />
                    ) : null}
                    <ul
                      className={`rx-pad-paper-list${!previewMode ? " rx-pad-print-only" : ""}`}
                    >
                      {complaintLines.length > 0 ? (
                        complaintLines.map((line, index) => (
                          <li key={`cc-${index}`}>{line}</li>
                        ))
                      ) : (
                        <li className="is-empty">—</li>
                      )}
                    </ul>
                  </section>

                  <section className="rx-pad-clinical-block">
                    <h4 className="rx-pad-section-heading">On Examinations</h4>
                    {!previewMode ? (
                      <>
                        <div className="rx-pad-vitals-mini no-print">
                          <label>
                            <span>BP</span>
                            <input
                              onChange={(event) => setVitalsBp(event.target.value)}
                              placeholder="e.g. 120/80"
                              type="text"
                              value={vitalsBp}
                            />
                          </label>
                          <label>
                            <span>Pulse</span>
                            <input
                              onChange={(event) => setVitalsPulse(event.target.value)}
                              placeholder="e.g. 72"
                              type="text"
                              value={vitalsPulse}
                            />
                          </label>
                          <label>
                            <span>Temp</span>
                            <input
                              onChange={(event) => setVitalsTemp(event.target.value)}
                              placeholder="e.g. 98.6°F"
                              type="text"
                              value={vitalsTemp}
                            />
                          </label>
                          <label>
                            <span>SpO₂</span>
                            <input
                              onChange={(event) => setVitalsSpo2(event.target.value)}
                              placeholder="e.g. 98%"
                              type="text"
                              value={vitalsSpo2}
                            />
                          </label>
                        </div>
                        <textarea
                          aria-label="On examination findings"
                          className="rx-pad-write-field no-print"
                          onChange={(event) => setClinicalExtraNotes(event.target.value)}
                          placeholder="Examination findings..."
                          rows={2}
                          value={clinicalExtraNotes}
                        />
                      </>
                    ) : null}
                    <ul
                      className={`rx-pad-paper-list${!previewMode ? " rx-pad-print-only" : ""}`}
                    >
                      {examinationLines.length > 0 ? (
                        examinationLines.map((line, index) => (
                          <li key={`oe-${index}`}>{line}</li>
                        ))
                      ) : (
                        <li className="is-empty">—</li>
                      )}
                    </ul>
                  </section>

                  <section className="rx-pad-clinical-block">
                    <h4 className="rx-pad-section-heading">Diagnosis</h4>
                    {!previewMode ? (
                      <textarea
                        aria-label="Diagnosis"
                        className="rx-pad-write-field no-print"
                        name="diagnosis"
                        onChange={(event) => setDiagnosis(event.target.value)}
                        placeholder="Enter diagnosis..."
                        rows={2}
                        value={diagnosis}
                      />
                    ) : null}
                    <ul
                      className={`rx-pad-paper-list${!previewMode ? " rx-pad-print-only" : ""}`}
                    >
                      {diagnosisLines.length > 0 ? (
                        diagnosisLines.map((line, index) => (
                          <li key={`dx-${index}`}>{line}</li>
                        ))
                      ) : (
                        <li className="is-empty">—</li>
                      )}
                    </ul>
                  </section>

                  <section className="rx-pad-clinical-block">
                    <h4 className="rx-pad-section-heading">Investigation</h4>
                    {!previewMode ? (
                      <textarea
                        aria-label="Investigations"
                        className="rx-pad-write-field no-print"
                        name="investigationAdvice"
                        onChange={(event) => setInvestigationAdvice(event.target.value)}
                        placeholder="Enter investigations..."
                        rows={3}
                        value={investigationAdvice}
                      />
                    ) : null}
                    <ul
                      className={`rx-pad-paper-list${!previewMode ? " rx-pad-print-only" : ""}`}
                    >
                      {investigationLines.length > 0 ? (
                        investigationLines.map((line, index) => (
                          <li key={`inv-${index}`}>{line}</li>
                        ))
                      ) : (
                        <li className="is-empty">—</li>
                      )}
                    </ul>
                  </section>
                </aside>

                {/* Right Rx Column */}
                <section className="rx-pad-col-right">
                  <div className="rx-pad-right-top">
                    <div className="rx-pad-rx-crest">
                      <span className="rx-pad-rx-symbol">Rx,</span>
                      {!previewMode ? (
                        <small className="no-print">
                          {filledMedicineCount} medicine{filledMedicineCount === 1 ? "" : "s"}
                        </small>
                      ) : null}
                    </div>

                    {/* Numbered Medicines List */}
                    {!previewMode ? (
                      <div className="rx-pad-med-list no-print">
                        {medRows.map((row, index) => (
                          <article className="rx-pad-med-line-editor" key={row.uid}>
                            <div className="rx-pad-med-line1">
                              <span className="rx-pad-med-num">{index + 1}.</span>
                              <input
                                className="rx-pad-med-name-input"
                                list="rx-pad-medicine-datalist"
                                maxLength={160}
                                onChange={(event) => {
                                  const typed = event.target.value;
                                  const exact = library.medicines.find(
                                    (m) => m.name.toLowerCase() === typed.trim().toLowerCase(),
                                  );
                                  updateMedRow(row.uid, {
                                    medicineName: typed,
                                    ...(exact
                                      ? {
                                          genericName: exact.genericName ?? "",
                                          strength: exact.strength ?? "",
                                          route: exact.route ?? row.route,
                                        }
                                      : {}),
                                  });
                                }}
                                placeholder="Tab. Relanab / Napa Extend"
                                value={row.medicineName}
                              />
                              <input
                                className="rx-pad-med-strength-input"
                                maxLength={80}
                                onChange={(event) =>
                                  updateMedRow(row.uid, { strength: event.target.value })
                                }
                                placeholder="750 mg"
                                value={row.strength}
                              />
                              <button
                                aria-label={`Remove medicine row ${index + 1}`}
                                className="rx-pad-med-remove no-print"
                                onClick={() => removeMedRow(row.uid)}
                                title="Remove medicine"
                                type="button"
                              >
                                <Icon name="close" size={14} />
                              </button>
                            </div>

                            <div className="rx-pad-med-line2">
                              <input
                                aria-label={`Schedule for medicine ${index + 1}`}
                                maxLength={160}
                                onChange={(event) =>
                                  updateMedRow(row.uid, { frequency: event.target.value })
                                }
                                placeholder="১ + ০ + ১ টি"
                                value={row.frequency}
                              />
                              <select
                                aria-label={`Meal timing for medicine ${index + 1}`}
                                onChange={(event) =>
                                  updateMedRow(row.uid, { instructions: event.target.value })
                                }
                                value={row.instructions}
                              >
                                {TIMING_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                                {!TIMING_OPTIONS.includes(
                                  row.instructions as (typeof TIMING_OPTIONS)[number],
                                ) && row.instructions ? (
                                  <option value={row.instructions}>{row.instructions}</option>
                                ) : null}
                              </select>
                              <input
                                aria-label={`Duration for medicine ${index + 1}`}
                                maxLength={120}
                                onChange={(event) =>
                                  updateMedRow(row.uid, { duration: event.target.value })
                                }
                                placeholder="১ মাস / ১৪ দিন"
                                value={row.duration}
                              />
                            </div>

                            <div className="rx-pad-med-helper no-print">
                              <div className="rx-pad-chip-row">
                                {SCHEDULE_PRESETS.map((sched) => (
                                  <button
                                    className={`rx-pad-chip is-mini${
                                      row.frequency === sched ? " is-active" : ""
                                    }`}
                                    key={sched}
                                    onClick={() => updateMedRow(row.uid, { frequency: sched })}
                                    type="button"
                                  >
                                    {sched}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </article>
                        ))}

                        <datalist id="rx-pad-medicine-datalist">
                          {library.medicines.map((med) => (
                            <option key={med.id} value={med.name} />
                          ))}
                        </datalist>

                        <button
                          className="rx-pad-add-med-btn no-print"
                          disabled={medRows.length >= MAX_MEDICINES}
                          onClick={() =>
                            setMedRows((prev) => [...prev, emptyMedicine(nextUid("med"))])
                          }
                          type="button"
                        >
                          + Add medicine
                        </button>
                      </div>
                    ) : null}

                    <ol
                      className={`rx-pad-paper-med-list${
                        !previewMode ? " rx-pad-print-only" : ""
                      }`}
                    >
                      {previewMedicines.length > 0 ? (
                        previewMedicines.map((row, index) => {
                          const formattedStrength = formatMedicineStrength(row.strength);
                          return (
                            <li className="rx-pad-paper-med-item" key={`preview-${row.uid}`}>
                              <div className="rx-pad-paper-med-line1">
                                <span className="rx-pad-med-num">{index + 1}.</span>
                                <span className="rx-pad-paper-med-title">
                                  <strong>{row.medicineName}</strong>
                                  {formattedStrength ? (
                                    <strong className="rx-pad-paper-med-strength">
                                      {formattedStrength}
                                    </strong>
                                  ) : null}
                                </span>
                                {row.genericName ? (
                                  <span className="rx-pad-paper-med-generic">
                                    ({row.genericName})
                                  </span>
                                ) : null}
                              </div>
                              <div className="rx-pad-paper-med-line2">
                                <span>{row.frequency || "১ + ০ + ১ টি"}</span>
                                <span>{row.instructions || "—"}</span>
                                <span>{row.duration || "—"}</span>
                              </div>
                            </li>
                          );
                        })
                      ) : (
                        <li className="rx-pad-paper-med-empty">No medicines added yet.</li>
                      )}
                    </ol>

                    {/* Advice / উপদেশঃ */}
                    <section className="rx-pad-advice-block">
                      <h4 className="rx-pad-section-heading">উপদেশঃ</h4>
                      {!previewMode ? (
                        <textarea
                          aria-label="General advice"
                          className="rx-pad-write-field no-print"
                          name="advice"
                          onChange={(event) => setAdvice(event.target.value)}
                          placeholder="প্রতি লাইনে একটি করে উপদেশ লিখুন..."
                          rows={2}
                          value={advice}
                        />
                      ) : null}
                      <ol
                        className={`rx-pad-paper-numbered-list${
                          !previewMode ? " rx-pad-print-only" : ""
                        }`}
                      >
                        {adviceLines.length > 0 ? (
                          adviceLines.map((line, index) => (
                            <li key={`adv-${index}`}>{line.replace(/^\d+[\.)]\s*/, "")}</li>
                          ))
                        ) : (
                          <li className="is-empty">—</li>
                        )}
                      </ol>
                      {lifestyleAdvice || dietAdvice || exerciseAdvice ? (
                        <div className="rx-pad-sub-advice">
                          {lifestyleAdvice ? (
                            <span>
                              <strong>Lifestyle:</strong> {lifestyleAdvice}
                            </span>
                          ) : null}
                          {dietAdvice ? (
                            <span>
                              <strong>Diet:</strong> {dietAdvice}
                            </span>
                          ) : null}
                          {exerciseAdvice ? (
                            <span>
                              <strong>Exercise:</strong> {exerciseAdvice}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </section>

                    {/* Next Visit / পরবর্তী সাক্ষাতঃ */}
                    <section className="rx-pad-followup-block">
                      <div className="rx-pad-followup-inline">
                        <h4 className="rx-pad-section-heading">পরবর্তী সাক্ষাতঃ</h4>
                        <p className="rx-pad-followup-summary">{followUpSummaryBn}</p>
                        {!previewMode ? (
                          <div className="rx-pad-followup-controls no-print">
                            <input
                              aria-label="Follow-up date"
                              name="followUpDate"
                              onChange={(event) => setFollowUpDate(event.target.value)}
                              type="date"
                              value={followUpDate}
                            />
                            <div className="rx-pad-chip-row">
                              {[3, 7, 14, 30].map((days) => (
                                <button
                                  className="rx-pad-chip is-mini"
                                  key={days}
                                  onClick={() => setFollowUpDate(futureDateIso(days))}
                                  type="button"
                                >
                                  +{days}d
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </section>
                  </div>

                  {/* Signature & Bottom Reminders */}
                  <div className="rx-pad-right-bottom">
                    <div className="rx-pad-signature-wrap">
                      <div className="rx-pad-signature">
                        <div className="rx-pad-sig-line" />
                        <span className="rx-pad-sig-label">Signature</span>
                        <strong>{doctorTitle}</strong>
                      </div>
                    </div>

                    <ul className="rx-pad-reminders">
                      <li>
                        {followUpDays !== null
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

              {/* 4. Full-Width Bottom Chamber Footer */}
              <footer className="rx-pad-chamber-footer">
                <div className="rx-pad-chamber-left">
                  {previewMode ? (
                    <>
                      <p className="rx-pad-chamber-lines">
                        <strong>চেম্বারঃ</strong> {chamberInfoText}
                      </p>
                      {serialPhoneText ? (
                        <p className="rx-pad-chamber-phone">
                          <strong>সিরিয়ালের জন্যঃ</strong> {serialPhoneText}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <label className="rx-pad-footer-field is-inline">
                        <span>চেম্বারঃ</span>
                        <input
                          aria-label="Chamber address"
                          onChange={(event) =>
                            setChamberInfoText(event.target.value)
                          }
                          type="text"
                          value={chamberInfoText.replace(/\r?\n/g, ", ")}
                        />
                      </label>
                      <label className="rx-pad-footer-field is-inline">
                        <span>সিরিয়ালের জন্যঃ</span>
                        <input
                          aria-label="Serial booking phone number"
                          onChange={(event) => setSerialPhoneText(event.target.value)}
                          placeholder="01XXXXXXXXX"
                          type="text"
                          value={serialPhoneText}
                        />
                      </label>
                    </>
                  )}
                </div>

                <div className="rx-pad-chamber-right">
                  {previewMode ? (
                    <>
                      <strong className="rx-pad-visiting-title">রোগী দেখার সময়ঃ</strong>
                      <p className="rx-pad-visiting-hours">{visitingHoursText}</p>
                    </>
                  ) : (
                    <label className="rx-pad-footer-field is-right">
                      <span>রোগী দেখার সময়ঃ</span>
                      <input
                        aria-label="Visiting hours"
                        onChange={(event) => setVisitingHoursText(event.target.value)}
                        placeholder="বিকাল ৩টা – রাত ৯টা"
                        type="text"
                        value={visitingHoursText}
                      />
                    </label>
                  )}
                </div>
              </footer>
            </div>
          </div>
          </form>
        </div>

          {/* Right-Side Doctor Command Panel */}
          <aside className="rx-pad-side-rail rx-pad-ribbon no-print" aria-label="Prescription controls">
            <div className="rx-pad-rail-card rx-pad-rail-header-card">
              {sidebarMeta ? (
                <div className="rx-pad-rail-meta">{sidebarMeta}</div>
              ) : (
                <div className="rx-pad-rail-meta">
                  <div className="rx-pad-rail-top-row">
                    <span className="rx-pad-rail-badge">Digital Rx</span>
                  </div>
                  <h3 className="rx-pad-rail-title">{title ?? "Prescription Pad"}</h3>
                </div>
              )}
            </div>

            <div className="rx-pad-rail-card">
              <div className="rx-pad-rail-card-head">
                <span className="rx-pad-rail-card-title">
                  <Icon name="users" size={13} />
                  Patient &amp; Visit
                </span>
                <div className="rx-pad-rail-card-head-right">
                  {!isLockedVisit && !selectedAppointment && !defaultPatient ? (
                    <button
                      className="rx-pad-new-id-btn"
                      onClick={regenerateWalkInId}
                      title="Generate a fresh walk-in patient ID"
                      type="button"
                    >
                      New ID
                    </button>
                  ) : null}
                  <span
                    className={`rx-pad-status-pill${
                      initialPrescription
                        ? initialPrescription.status === "SIGNED"
                          ? " is-emerald"
                          : initialPrescription.status === "VOIDED"
                            ? " is-muted"
                            : " is-amber"
                        : !selectedAppointment
                          ? " is-muted"
                          : needsAutoCheckIn
                            ? " is-amber"
                            : " is-emerald"
                    }`}
                  >
                    {initialPrescription
                      ? `${initialPrescription.status === "SIGNED" ? "Signed" : initialPrescription.status === "VOIDED" ? "Voided" : "Draft"} · v${initialPrescription.version}`
                      : !selectedAppointment
                        ? "Preview"
                        : needsAutoCheckIn
                          ? "Auto check-in"
                          : "Ready"}
                  </span>
                </div>
              </div>

              {isLockedVisit && selectedAppointment ? (
                <div className="rx-pad-locked-visit">
                  <strong>{selectedAppointment.patientName}</strong>
                  <span>
                    {selectedAppointment.patientCode} · {selectedAppointment.code}
                  </span>
                  <span>
                    {selectedAppointment.appointmentDateLabel} · {selectedAppointment.doctorName}
                  </span>
                </div>
              ) : (
                <label className="rx-pad-visit-picker">
                  <select
                    aria-label="Target visit or patient"
                    onChange={(event) => handleSelectAppointment(event.target.value)}
                    value={selectedAppointmentId}
                  >
                    <option value="">
                      {defaultPatient
                        ? `${defaultPatient.name} (${defaultPatient.code}) · Preview`
                        : "Template / Preview Pad (no visit linked)"}
                    </option>
                    {appointments.map((appt) => {
                      const statusLabel = formatPadAppointmentStatus(appt.status);
                      return (
                        <option key={appt.id} value={appt.id}>
                          {appt.code} · {appt.patientName} ({appt.patientCode}) · {appt.appointmentDateLabel}
                          {statusLabel ? ` · ${statusLabel}` : ""}
                        </option>
                      );
                    })}
                  </select>
                </label>
              )}

              {!previewMode && !isViewOnly ? (
                <div className="rx-pad-rail-patient-mini">
                  <label>
                    <span>Ref / Visit</span>
                    <input
                      onChange={(event) => setReferenceNo(event.target.value)}
                      type="text"
                      value={referenceNo}
                    />
                  </label>
                  <label>
                    <span>Gender</span>
                    <input
                      onChange={(event) => setPatientGenderText(event.target.value)}
                      placeholder="Gender"
                      type="text"
                      value={patientGenderText}
                    />
                  </label>
                  <label>
                    <span>Blood</span>
                    <input
                      onChange={(event) => setPatientBloodText(event.target.value)}
                      placeholder="Blood"
                      type="text"
                      value={patientBloodText}
                    />
                  </label>
                </div>
              ) : null}
            </div>

            <div className="rx-pad-rail-card">
              {!isViewOnly ? (
                <div className="rx-pad-mode-switch is-full" role="group" aria-label="Prescription pad mode">
                  <button
                    aria-pressed={!previewMode}
                    className={`rx-pad-mode-btn${!previewMode ? " is-active" : ""}`}
                    onClick={() => setPreviewMode(false)}
                    type="button"
                  >
                    Write Mode
                  </button>
                  <button
                    aria-pressed={previewMode}
                    className={`rx-pad-mode-btn${previewMode ? " is-active" : ""}`}
                    onClick={() => setPreviewMode(true)}
                    type="button"
                  >
                    Paper Preview
                  </button>
                </div>
              ) : null}

              {isViewOnly ? (
                <button
                  className="rx-pad-print-btn is-full"
                  onClick={handlePrintPad}
                  type="button"
                >
                  <Icon name="file" size={14} />
                  Print A4 Pad
                </button>
              ) : (
                <div className="rx-pad-rail-actions">
                  <button
                    className="rx-pad-save-btn"
                    disabled={
                      isSubmitting ||
                      (!selectedAppointment && !initialPrescription) ||
                      !canCreatePrescription ||
                      filledMedicineCount === 0
                    }
                    form={formId}
                    onClick={() => setPublishOnSubmit(true)}
                    style={{ width: "100%" }}
                    title={
                      !selectedAppointment && !initialPrescription
                        ? "Select an eligible visit to save and publish"
                        : !canCreatePrescription
                          ? "Your account does not have permission to save prescriptions"
                          : filledMedicineCount === 0
                            ? "Add at least one medicine (2+ characters) first"
                            : "Save, sign, and publish immediately to the patient dashboard"
                    }
                    type="submit"
                  >
                    <Icon name="check" size={14} />
                    {isSubmitting && publishOnSubmit
                      ? "Publishing..."
                      : "Save & Publish to Patient"}
                  </button>
                  <div className="rx-pad-rail-actions-secondary">
                    <button
                      className="rx-pad-print-btn"
                      disabled={
                        isSubmitting ||
                        (!selectedAppointment && !initialPrescription) ||
                        !canCreatePrescription ||
                        filledMedicineCount === 0
                      }
                      form={formId}
                      onClick={() => setPublishOnSubmit(false)}
                      title={
                        mode === "edit"
                          ? "Save changes as draft without publishing yet"
                          : "Save as editable draft before publishing"
                      }
                      type="submit"
                    >
                      <Icon name="clipboard" size={13} />
                      {isSubmitting && !publishOnSubmit
                        ? "Saving..."
                        : "Save Draft"}
                    </button>
                    <button
                      className="rx-pad-print-btn"
                      onClick={handlePrintPad}
                      type="button"
                    >
                      <Icon name="file" size={13} />
                      Print Pad
                    </button>
                  </div>
                </div>
              )}

              {isViewOnly ? (
                <p className="rx-pad-hint-banner">
                  {initialPrescription?.status === "VOIDED"
                    ? "This version is voided and read-only."
                    : "Signed & locked. Create a revision below to edit."}
                </p>
              ) : !selectedAppointment && !initialPrescription ? (
                <p className="rx-pad-hint-banner">
                  Preview &amp; Print ready. Link an active visit above to save.
                </p>
              ) : !canCreatePrescription ? (
                <p className="rx-pad-hint-banner">
                  Read-only role — preview &amp; print available.
                </p>
              ) : hasShortMedicineName ? (
                <p className="rx-pad-hint-banner is-warn">
                  Medicine name must be at least 2 characters.
                </p>
              ) : filledMedicineCount === 0 ? (
                <p className="rx-pad-hint-banner">
                  Add at least one medicine (2+ chars) to save.
                </p>
              ) : needsAutoCheckIn ? (
                <p className="rx-pad-hint-banner is-info">
                  Auto check-in runs when saving this draft.
                </p>
              ) : null}

              {sidebarAfterActions ? (
                <div className="rx-pad-rail-after-actions">{sidebarAfterActions}</div>
              ) : null}
            </div>

            <div className="rx-pad-rail-card">
              <div className="rx-pad-rail-card-head">
                <span className="rx-pad-rail-card-title">
                  <Icon name="file" size={13} />
                  Pad Template
                </span>
                <span className="rx-pad-rail-card-sub">
                  {templateSaveNotice ?? "3 layouts"}
                </span>
              </div>
              <div
                aria-label="Prescription pad template"
                className="rx-pad-template-grid"
                role="radiogroup"
              >
                {PRESCRIPTION_TEMPLATES.map((tpl) => {
                  const selected = templateKey === tpl.key;
                  return (
                    <button
                      aria-checked={selected}
                      className={`rx-pad-template-card${selected ? " is-active" : ""}`}
                      key={tpl.key}
                      onClick={() => handleSelectTemplate(tpl.key)}
                      role="radio"
                      type="button"
                    >
                      <TemplateLayoutThumbnail templateKey={tpl.key} />
                      <span className="rx-pad-template-meta">
                        <strong>{tpl.name}</strong>
                        <small>{tpl.subtitle}</small>
                      </span>
                      {selected ? (
                        <span
                          className="rx-pad-template-check"
                          aria-hidden="true"
                          style={{ background: tpl.primaryHex }}
                        >
                          <Icon name="check" size={12} />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {!isViewOnly ? (
                <div className="rx-pad-logo-bar">
                  <div className="rx-pad-logo-preview" aria-hidden="true">
                    {customLogoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img alt="" height={26} src={customLogoUrl} width={26} />
                    ) : (
                      <HolyLifeMark size={26} />
                    )}
                  </div>
                  <div className="rx-pad-logo-meta">
                    <strong>Pad Logo</strong>
                    <small>{logoStatus ?? "PNG / JPG · Max 2 MB"}</small>
                  </div>
                  <input
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={handleLogoFileChange}
                    ref={logoInputRef}
                    type="file"
                  />
                  <div className="rx-pad-logo-actions">
                    <button
                      className="rx-pad-logo-btn"
                      disabled={logoUploading}
                      onClick={() => logoInputRef.current?.click()}
                      type="button"
                    >
                      Change Logo
                    </button>
                    {customLogoUrl ? (
                      <button
                        className="rx-pad-logo-reset-btn"
                        disabled={logoUploading}
                        onClick={handleResetLogo}
                        type="button"
                      >
                        Reset
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>

            {!isViewOnly ? (
              <div className="rx-pad-rail-card">
                <div className="rx-pad-rail-card-head">
                  <span className="rx-pad-rail-card-title">
                    <Icon name="activity" size={13} />
                    Clinical Presets
                  </span>
                  <span className="rx-pad-rail-card-sub">1-click</span>
                </div>
                <div className="rx-pad-presets-grid">
                  {CLINICAL_TEMPLATES.map((tpl) => (
                    <button
                      className={`rx-pad-preset-tile${activePresetKey === tpl.key ? " is-active" : ""}`}
                      key={tpl.key}
                      onClick={() => applyClinicalTemplate(tpl)}
                      type="button"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {!isViewOnly && !previewMode ? (
              <div className="rx-pad-rail-card">
                <div className="rx-pad-rail-card-head">
                  <span className="rx-pad-rail-card-title">
                    <Icon name="book" size={13} />
                    Quick Insert
                  </span>
                </div>
                <div className="rx-pad-med-search-wrap">
                  <div className="rx-pad-search-box">
                    <span className="rx-pad-search-icon" aria-hidden="true">
                      <Icon name="search" size={13} />
                    </span>
                    <input
                      aria-label="Search Holy Life medicine catalog"
                      onChange={(event) => setQuickMedSearch(event.target.value)}
                      placeholder="Search medicine catalog…"
                      type="search"
                      value={quickMedSearch}
                    />
                  </div>
                  {quickMedMatches.length > 0 ? (
                    <div className="rx-pad-search-dropdown" role="listbox">
                      {quickMedMatches.map((med) => (
                        <button
                          key={med.id}
                          onClick={() => addCatalogMedicine(med)}
                          type="button"
                        >
                          <strong>
                            {med.name}
                            {med.strength ? ` · ${med.strength}` : ""}
                          </strong>
                          <span>
                            {[med.genericName, med.dosageForm, med.route].filter(Boolean).join(" · ")}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                {library.medicineTemplates.length > 0 ? (
                  <select
                    aria-label="Insert medicine template"
                    className="rx-pad-template-select"
                    defaultValue=""
                    onChange={(event) => {
                      if (event.target.value) addMedicineTemplate(event.target.value);
                      event.target.value = "";
                    }}
                  >
                    <option value="">Insert medicine template…</option>
                    {library.medicineTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.medicineName})
                      </option>
                    ))}
                  </select>
                ) : null}

                {library.investigationTemplates.length > 0 ? (
                  <select
                    aria-label="Insert investigation template"
                    className="rx-pad-template-select"
                    defaultValue=""
                    onChange={(event) => {
                      if (event.target.value) applyInvestigationTemplate(event.target.value);
                      event.target.value = "";
                    }}
                  >
                    <option value="">Insert investigation template…</option>
                    {library.investigationTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name}
                      </option>
                    ))}
                  </select>
                ) : null}

                {library.adviceTemplates.length > 0 ? (
                  <select
                    aria-label="Insert advice template"
                    className="rx-pad-template-select"
                    defaultValue=""
                    onChange={(event) => {
                      if (event.target.value) applyAdviceTemplate(event.target.value);
                      event.target.value = "";
                    }}
                  >
                    <option value="">Insert advice template…</option>
                    {library.adviceTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        [{tpl.kind}] {tpl.name}
                      </option>
                    ))}
                  </select>
                ) : null}

                <div className="rx-pad-quick-tabs" role="tablist" aria-label="Quick add chips">
                  <button
                    aria-selected={quickTab === "complaints"}
                    className={`rx-pad-quick-tab${quickTab === "complaints" ? " is-active" : ""}`}
                    onClick={() => setQuickTab("complaints")}
                    role="tab"
                    type="button"
                  >
                    C/C
                  </button>
                  <button
                    aria-selected={quickTab === "tests"}
                    className={`rx-pad-quick-tab${quickTab === "tests" ? " is-active" : ""}`}
                    onClick={() => setQuickTab("tests")}
                    role="tab"
                    type="button"
                  >
                    Tests
                  </button>
                  <button
                    aria-selected={quickTab === "advice"}
                    className={`rx-pad-quick-tab${quickTab === "advice" ? " is-active" : ""}`}
                    onClick={() => setQuickTab("advice")}
                    role="tab"
                    type="button"
                  >
                    Advice
                  </button>
                </div>

                {quickTab === "advice" ? (
                  <div className="rx-pad-advice-list">
                    {ADVICE_PRESETS.map((item) => (
                      <button
                        className="rx-pad-advice-row"
                        key={item}
                        onClick={() => setAdvice((curr) => appendLine(curr, item))}
                        type="button"
                      >
                        <span className="rx-pad-advice-plus" aria-hidden="true">+</span>
                        <span>{item}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="rx-pad-chip-row">
                    {quickTab === "complaints"
                      ? COMPLAINT_PRESETS.map((item) => (
                          <button
                            className="rx-pad-chip is-mini"
                            key={item}
                            onClick={() => setComplaintsText((curr) => appendLine(curr, item))}
                            type="button"
                          >
                            + {item}
                          </button>
                        ))
                      : INVESTIGATION_PRESETS.map((item) => (
                          <button
                            className="rx-pad-chip is-mini"
                            key={item}
                            onClick={() =>
                              setInvestigationAdvice((curr) => appendLine(curr, item))
                            }
                            type="button"
                          >
                            + {item}
                          </button>
                        ))}
                  </div>
                )}
              </div>
            ) : null}
          </aside>
        </div>
    </div>
  );
}
