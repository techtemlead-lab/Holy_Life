"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  FileText,
  Globe,
  ImagePlus,
  Languages,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Upload,
  X,
} from "lucide-react";
import {
  DoctorAccountFields,
  type LinkableDoctorUser,
} from "@/components/appointments/doctor-account-fields";

type DepartmentOption = {
  id: string;
  name: string;
  nameBn: string | null;
};

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-border bg-background px-3.5 text-[14.5px] font-medium text-foreground shadow-2xs transition placeholder:font-normal placeholder:text-muted-foreground/70 focus:border-teal-600 focus:outline-none focus:ring-3 focus:ring-teal-600/15";

const LABEL_CLASS = "block text-[13px] font-semibold text-foreground";

function slugPreview(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^Dr\.?\s+/i, "").trim();
  if (!cleaned) return "DR";
  return (
    cleaned
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "DR"
  );
}

function SectionBadge({ number, done }: { number: string; done?: boolean }) {
  return (
    <span
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-xl border font-[family-name:var(--font-display-stack)] text-[13px] font-bold transition ${
        done
          ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
          : "border-border bg-secondary/70 text-foreground"
      }`}
    >
      {done ? <Check className="size-4" /> : number}
    </span>
  );
}

function BanglaToggle({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      aria-expanded={open}
      className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition ${
        open
          ? "border-teal-600/40 bg-teal-50 text-teal-800 dark:border-teal-700 dark:bg-teal-950/50 dark:text-teal-300"
          : "border-border bg-background text-muted-foreground hover:border-border/90 hover:text-foreground"
      }`}
      onClick={onToggle}
      type="button"
    >
      <Languages className="size-3.5" />
      <span>{open ? "Hide বাংলা" : "+ বাংলা fields"}</span>
    </button>
  );
}

export function DoctorCreateStudio({
  departments,
  suggestedCode,
  suggestedDisplayOrder,
  linkableUsers,
}: {
  departments: DepartmentOption[];
  suggestedCode: string;
  suggestedDisplayOrder: number;
  linkableUsers: LinkableDoctorUser[];
}) {
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  // Core identity
  const [name, setName] = useState("");
  const [code, setCode] = useState(suggestedCode);
  const [departmentId, setDepartmentId] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [designation, setDesignation] = useState("Consultant");
  const [qualifications, setQualifications] = useState("");
  const [experienceYears, setExperienceYears] = useState("0");
  const [displayOrder, setDisplayOrder] = useState(String(suggestedDisplayOrder));
  const [slug, setSlug] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);

  // Chamber & fees
  const [consultationFee, setConsultationFee] = useState("0");
  const [roomLabel, setRoomLabel] = useState("");
  const [location, setLocation] = useState("Holy Life, Rangpur");

  // Media & bio
  const [bio, setBio] = useState("");
  const [photoSource, setPhotoSource] = useState<"upload" | "url">("upload");
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState("");

  // Bangla localization panel toggles (inputs remain mounted in DOM)
  const [showIdentityBn, setShowIdentityBn] = useState(false);
  const [showChamberBn, setShowChamberBn] = useState(false);
  const [showBioBn, setShowBioBn] = useState(false);

  // Submitting state
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const selectedDepartment = useMemo(
    () => departments.find((item) => item.id === departmentId) ?? null,
    [departmentId, departments],
  );

  const previewImageUrl = useMemo(() => {
    if (photoSource === "upload") return filePreviewUrl;
    const trimmed = imageUrlInput.trim();
    return /^https:\/\//i.test(trimmed) ? trimmed : null;
  }, [filePreviewUrl, imageUrlInput, photoSource]);

  const parsedFee = Number(consultationFee);
  const parsedExperience = Number(experienceYears);
  const parsedOrder = Number(displayOrder);
  const displaySlugPlaceholder = slugPreview(name) || slugPreview(code) || "dr-full-name";

  const requiredChecks = [
    name.trim().length >= 2,
    code.trim().length >= 3,
    Boolean(departmentId),
    specialization.trim().length >= 2,
  ];
  const requiredReadyCount = requiredChecks.filter(Boolean).length;
  const identityDone = requiredReadyCount === 4;
  const chamberDone =
    (Number.isFinite(parsedFee) && parsedFee > 0) || roomLabel.trim().length > 0;
  const bioDone = Boolean(previewImageUrl) || bio.trim().length >= 10;

  function handleFileChange(file: File | null) {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (!file) {
      setFilePreviewUrl(null);
      setSelectedFileName(null);
      return;
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setFilePreviewUrl(url);
    setSelectedFileName(file.name);
    setImageUrlInput("");
  }

  function clearFile() {
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setFilePreviewUrl(null);
    setSelectedFileName(null);
  }

  function switchPhotoSource(next: "upload" | "url") {
    if (next === photoSource) return;
    setPhotoSource(next);
    if (next === "upload") {
      setImageUrlInput("");
    } else {
      clearFile();
    }
  }

  function jumpToSection(id: string) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
      {/* Left: Main Creation Form */}
      <form
        action="/api/admin/healthcare/doctors"
        className="space-y-5"
        encType="multipart/form-data"
        method="post"
        onSubmit={() => setSubmitting(true)}
      >
        {/* Interactive Section Jump Bar */}
        <nav
          aria-label="Form sections"
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/80 bg-card p-2.5 shadow-2xs"
        >
          {[
            { id: "sec-identity", label: "1. Identity & Specialty", done: identityDone },
            { id: "sec-chamber", label: "2. Chamber & Fees", done: chamberDone },
            { id: "sec-bio", label: "3. Photo & Bio", done: bioDone },
            { id: "sec-login", label: "4. Login Access", done: false },
          ].map((item) => (
            <button
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-semibold transition ${
                item.done
                  ? "border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-transparent bg-secondary/60 text-foreground hover:bg-secondary"
              }`}
              key={item.id}
              onClick={() => jumpToSection(item.id)}
              type="button"
            >
              {item.done ? (
                <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Circle className="size-3 text-muted-foreground/70" />
              )}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Card 1: Identity & Specialty */}
        <section
          className="scroll-mt-24 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-10px_rgb(15_23_42/8%)]"
          id="sec-identity"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 bg-slate-50/75 px-5 py-4 sm:px-6 dark:bg-slate-900/45">
            <div className="flex min-w-0 items-center gap-3.5">
              <SectionBadge done={identityDone} number="01" />
              <div className="min-w-0">
                <h2 className="font-[family-name:var(--font-display-stack)] text-[17px] font-bold tracking-[-0.015em] text-foreground">
                  Identity &amp; specialty
                </h2>
                <p className="text-[13px] text-muted-foreground">
                  Core profile shown on the Appointment page, Our Expertise, and prescriptions.
                </p>
              </div>
            </div>
            <BanglaToggle
              onToggle={() => setShowIdentityBn((prev) => !prev)}
              open={showIdentityBn}
            />
          </div>

          <div className="space-y-4 p-5 sm:p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 sm:col-span-2">
                <span className={LABEL_CLASS}>
                  Full name (English) <em className="not-italic text-rose-600">*</em>
                </span>
                <input
                  className={INPUT_CLASS}
                  maxLength={100}
                  name="name"
                  onChange={(event) => setName(event.currentTarget.value)}
                  placeholder="e.g. Dr. Ayesha Siddiqua"
                  required
                  value={name}
                />
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>
                  Doctor code <em className="not-italic text-rose-600">*</em>
                </span>
                <input
                  className={`${INPUT_CLASS} font-mono uppercase`}
                  maxLength={30}
                  name="code"
                  onChange={(event) => setCode(event.currentTarget.value)}
                  placeholder={suggestedCode}
                  required
                  value={code}
                />
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>
                  Department <em className="not-italic text-rose-600">*</em>
                </span>
                <select
                  className={INPUT_CLASS}
                  name="departmentId"
                  onChange={(event) => setDepartmentId(event.currentTarget.value)}
                  required
                  value={departmentId}
                >
                  <option disabled value="">
                    Select department
                  </option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                      {dept.nameBn ? ` — ${dept.nameBn}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>
                  Specialization (English) <em className="not-italic text-rose-600">*</em>
                </span>
                <input
                  className={INPUT_CLASS}
                  maxLength={160}
                  name="specialization"
                  onChange={(event) => setSpecialization(event.currentTarget.value)}
                  placeholder="e.g. Cardiology & Medicine"
                  required
                  value={specialization}
                />
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>
                  Designation (English) <em className="not-italic text-rose-600">*</em>
                </span>
                <input
                  className={INPUT_CLASS}
                  maxLength={100}
                  name="designation"
                  onChange={(event) => setDesignation(event.currentTarget.value)}
                  placeholder="Consultant"
                  required
                  value={designation}
                />
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className={LABEL_CLASS}>Qualifications (English)</span>
                <input
                  className={INPUT_CLASS}
                  maxLength={300}
                  name="qualifications"
                  onChange={(event) => setQualifications(event.currentTarget.value)}
                  placeholder="e.g. MBBS (DMC), FCPS (Medicine), MD"
                  value={qualifications}
                />
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>Experience (years)</span>
                <input
                  className={`${INPUT_CLASS} tabular-nums`}
                  max={80}
                  min={0}
                  name="experienceYears"
                  onChange={(event) => setExperienceYears(event.currentTarget.value)}
                  type="number"
                  value={experienceYears}
                />
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>Display index (Appointment order)</span>
                <input
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                  max={10000}
                  min={0}
                  name="displayOrder"
                  onChange={(event) => setDisplayOrder(event.currentTarget.value)}
                  type="number"
                  value={displayOrder}
                />
                <span className="block text-[12px] text-muted-foreground">
                  Lower index (0, 1, 2…) appears first on <code className="font-mono">/appointment</code>.
                </span>
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>Public URL slug</span>
                <input
                  className={`${INPUT_CLASS} font-mono`}
                  maxLength={80}
                  name="slug"
                  onChange={(event) => setSlug(event.currentTarget.value)}
                  placeholder={`${displaySlugPlaceholder} (auto)`}
                  value={slug}
                />
              </label>

              <label className="flex cursor-pointer items-center gap-3 self-end rounded-xl border border-amber-200/80 bg-amber-50/55 px-4 py-2.5 transition hover:bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/25">
                <input
                  checked={isFeatured}
                  className="size-4.5 accent-emerald-700"
                  name="isFeatured"
                  onChange={(event) => setIsFeatured(event.currentTarget.checked)}
                  type="checkbox"
                />
                <span className="min-w-0">
                  <strong className="flex items-center gap-1 text-[13.5px] font-semibold text-foreground">
                    <Star className="size-3.5 fill-amber-500 text-amber-500" />
                    Featured doctor
                  </strong>
                  <span className="block text-[12px] text-muted-foreground">
                    Highlight badge on public doctor listings.
                  </span>
                </span>
              </label>
            </div>

            {/* Bangla localization panel (always mounted so values submit cleanly) */}
            <div
              className={
                showIdentityBn
                  ? "grid grid-cols-1 gap-4 rounded-xl border border-teal-200/70 bg-teal-50/35 p-4 sm:grid-cols-2 dark:border-teal-900/50 dark:bg-teal-950/20"
                  : "hidden"
              }
            >
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-teal-900 sm:col-span-2 dark:text-teal-300">
                <Globe className="size-3.5" />
                বাংলা তথ্য (optional — shown when site language is Bangla)
              </p>
              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>পূর্ণ নাম (বাংলা)</span>
                <input
                  className={INPUT_CLASS}
                  maxLength={100}
                  name="nameBn"
                  placeholder="ডা. পূর্ণ নাম"
                />
              </label>
              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>পদবি (বাংলা)</span>
                <input
                  className={INPUT_CLASS}
                  maxLength={100}
                  name="designationBn"
                  placeholder="কনসালট্যান্ট"
                />
              </label>
              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>বিশেষায়ন (বাংলা)</span>
                <input
                  className={INPUT_CLASS}
                  maxLength={160}
                  name="specializationBn"
                  placeholder="মেডিসিন ও হৃদরোগ বিশেষজ্ঞ"
                />
              </label>
              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>যোগ্যতা (বাংলা)</span>
                <input
                  className={INPUT_CLASS}
                  maxLength={300}
                  name="qualificationsBn"
                  placeholder="এমবিবিএস, এফসিপিএস..."
                />
              </label>
            </div>
          </div>
        </section>

        {/* Card 2: Contact, Chamber & Fees */}
        <section
          className="scroll-mt-24 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-10px_rgb(15_23_42/8%)]"
          id="sec-chamber"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 bg-slate-50/75 px-5 py-4 sm:px-6 dark:bg-slate-900/45">
            <div className="flex min-w-0 items-center gap-3.5">
              <SectionBadge done={chamberDone} number="02" />
              <div className="min-w-0">
                <h2 className="font-[family-name:var(--font-display-stack)] text-[17px] font-bold tracking-[-0.015em] text-foreground">
                  Contact, chamber &amp; fees
                </h2>
                <p className="text-[13px] text-muted-foreground">
                  Consultation pricing, room label, and approved contact details.
                </p>
              </div>
            </div>
            <BanglaToggle
              onToggle={() => setShowChamberBn((prev) => !prev)}
              open={showChamberBn}
            />
          </div>

          <div className="space-y-4 p-5 sm:p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>Contact email</span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    className={`${INPUT_CLASS} pl-10`}
                    maxLength={254}
                    name="email"
                    placeholder="doctor@holylife.com"
                    type="email"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>Mobile number</span>
                <div className="relative">
                  <Phone className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    className={`${INPUT_CLASS} pl-10 font-mono`}
                    inputMode="tel"
                    maxLength={20}
                    name="phone"
                    placeholder="01XXXXXXXXX"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>Consultation fee (BDT)</span>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[14.5px] font-bold text-muted-foreground">
                    ৳
                  </span>
                  <input
                    className={`${INPUT_CLASS} pl-8 font-mono tabular-nums`}
                    min={0}
                    name="consultationFee"
                    onChange={(event) => setConsultationFee(event.currentTarget.value)}
                    step="0.01"
                    type="number"
                    value={consultationFee}
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>Follow-up fee (BDT)</span>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[14.5px] font-bold text-muted-foreground">
                    ৳
                  </span>
                  <input
                    className={`${INPUT_CLASS} pl-8 font-mono tabular-nums`}
                    defaultValue={0}
                    min={0}
                    name="followUpFee"
                    step="0.01"
                    type="number"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>Room / chamber</span>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    className={`${INPUT_CLASS} pl-10`}
                    maxLength={100}
                    name="roomLabel"
                    onChange={(event) => setRoomLabel(event.currentTarget.value)}
                    placeholder="Chamber 201"
                    value={roomLabel}
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>Location</span>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    className={`${INPUT_CLASS} pl-10`}
                    maxLength={200}
                    name="location"
                    onChange={(event) => setLocation(event.currentTarget.value)}
                    value={location}
                  />
                </div>
              </label>
            </div>

            <div
              className={
                showChamberBn
                  ? "grid grid-cols-1 gap-4 rounded-xl border border-teal-200/70 bg-teal-50/35 p-4 sm:grid-cols-2 dark:border-teal-900/50 dark:bg-teal-950/20"
                  : "hidden"
              }
            >
              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>কক্ষ / চেম্বার (বাংলা)</span>
                <input
                  className={INPUT_CLASS}
                  maxLength={100}
                  name="roomLabelBn"
                  placeholder="চেম্বার ২০১"
                />
              </label>
              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>স্থান (বাংলা)</span>
                <input
                  className={INPUT_CLASS}
                  defaultValue="Holy Life, রংপুর"
                  maxLength={200}
                  name="locationBn"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Card 3: Profile Photo & Biography */}
        <section
          className="scroll-mt-24 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-10px_rgb(15_23_42/8%)]"
          id="sec-bio"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 bg-slate-50/75 px-5 py-4 sm:px-6 dark:bg-slate-900/45">
            <div className="flex min-w-0 items-center gap-3.5">
              <SectionBadge done={bioDone} number="03" />
              <div className="min-w-0">
                <h2 className="font-[family-name:var(--font-display-stack)] text-[17px] font-bold tracking-[-0.015em] text-foreground">
                  Profile photo &amp; biography
                </h2>
                <p className="text-[13px] text-muted-foreground">
                  Upload a crisp portrait (stored securely in DB) and write a concise clinical bio.
                </p>
              </div>
            </div>
            <BanglaToggle
              onToggle={() => setShowBioBn((prev) => !prev)}
              open={showBioBn}
            />
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            {/* Photo Source Picker */}
            <div className="space-y-3 rounded-2xl border border-border/80 bg-secondary/25 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-[13.5px] font-semibold text-foreground">
                  <ImagePlus className="size-4 text-teal-700 dark:text-teal-400" />
                  Doctor profile photo
                </span>
                <div className="inline-flex rounded-xl border border-border bg-background p-0.5">
                  <button
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12px] font-semibold transition ${
                      photoSource === "upload"
                        ? "bg-[#0C2E28] text-white dark:bg-emerald-600"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    onClick={() => switchPhotoSource("upload")}
                    type="button"
                  >
                    Upload file
                  </button>
                  <button
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12px] font-semibold transition ${
                      photoSource === "url"
                        ? "bg-[#0C2E28] text-white dark:bg-emerald-600"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    onClick={() => switchPhotoSource("url")}
                    type="button"
                  >
                    HTTPS URL
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="relative flex size-[84px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
                  {previewImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt="Doctor portrait preview"
                      className="size-full object-cover"
                      src={previewImageUrl}
                    />
                  ) : (
                    <span className="font-[family-name:var(--font-display-stack)] text-xl font-bold text-teal-800/70 dark:text-teal-300/70">
                      {getInitials(name)}
                    </span>
                  )}
                </div>

                {/* Keep both inputs mounted so only one has a value at submit time */}
                <div className="min-w-0 flex-1">
                  <div className={photoSource === "upload" ? "space-y-2" : "hidden"}>
                    <input
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      id={fileInputId}
                      name="profileImage"
                      onChange={(event) => handleFileChange(event.currentTarget.files?.[0] ?? null)}
                      ref={fileInputRef}
                      type="file"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-teal-600/50 bg-background px-4 text-[13px] font-semibold text-foreground transition hover:border-teal-600 hover:bg-teal-50/40 dark:hover:bg-teal-950/30"
                        htmlFor={fileInputId}
                      >
                        <Upload className="size-4 text-teal-700 dark:text-teal-400" />
                        {selectedFileName ? "Change photo" : "Choose JPG, PNG or WEBP"}
                      </label>
                      {selectedFileName ? (
                        <button
                          className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-xl border border-border bg-background px-3 text-[12.5px] font-medium text-muted-foreground transition hover:text-rose-600"
                          onClick={clearFile}
                          type="button"
                        >
                          <X className="size-3.5" />
                          Remove
                        </button>
                      ) : null}
                    </div>
                    <p className="truncate text-[12px] text-muted-foreground">
                      {selectedFileName ?? "Max 2 MB · Recommended square portrait (500×500px+)"}
                    </p>
                  </div>

                  <div className={photoSource === "url" ? "space-y-1.5" : "hidden"}>
                    <input
                      className={INPUT_CLASS}
                      name="profileImageUrl"
                      onChange={(event) => setImageUrlInput(event.currentTarget.value)}
                      placeholder="https://example.com/doctor-portrait.jpg"
                      type="text"
                      value={imageUrlInput}
                    />
                    <p className="text-[12px] text-muted-foreground">
                      Public HTTPS JPG, PNG, or WEBP URL. Holy Life downloads and saves it securely.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bio */}
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className={`${LABEL_CLASS} flex items-center gap-1.5`}>
                  <FileText className="size-3.5 text-muted-foreground" />
                  Professional bio (English)
                </span>
                <span className="font-mono text-[11.5px] text-muted-foreground">
                  {bio.length} / 3000
                </span>
              </div>
              <textarea
                className="min-h-[124px] w-full rounded-xl border border-border bg-background px-3.5 py-3 text-[14.5px] leading-relaxed text-foreground shadow-2xs transition placeholder:text-muted-foreground/70 focus:border-teal-600 focus:outline-none focus:ring-3 focus:ring-teal-600/15"
                maxLength={3000}
                name="bio"
                onChange={(event) => setBio(event.currentTarget.value)}
                placeholder="Write a brief overview of clinical focus, training, and patient care philosophy..."
                rows={4}
                value={bio}
              />
            </label>

            <div className={showBioBn ? "space-y-1.5" : "hidden"}>
              <label className="block space-y-1.5">
                <span className={LABEL_CLASS}>পেশাগত পরিচিতি (বাংলা)</span>
                <textarea
                  className="min-h-[112px] w-full rounded-xl border border-teal-200/80 bg-teal-50/25 px-3.5 py-3 text-[14.5px] leading-relaxed text-foreground shadow-2xs transition focus:border-teal-600 focus:outline-none focus:ring-3 focus:ring-teal-600/15 dark:border-teal-900/50 dark:bg-teal-950/20"
                  maxLength={3000}
                  name="bioBn"
                  placeholder="ডাক্তারের সংক্ষিপ্ত পেশাগত পরিচিতি লিখুন..."
                  rows={4}
                />
              </label>
            </div>
          </div>
        </section>

        {/* Card 4: Doctor Login & Portal Access */}
        <section
          className="scroll-mt-24 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_8px_24px_-10px_rgb(15_23_42/8%)]"
          id="sec-login"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 bg-slate-50/75 px-5 py-4 sm:px-6 dark:bg-slate-900/45">
            <div className="flex min-w-0 items-center gap-3.5">
              <SectionBadge number="04" />
              <div className="min-w-0">
                <h2 className="font-[family-name:var(--font-display-stack)] text-[17px] font-bold tracking-[-0.015em] text-foreground">
                  Doctor login &amp; portal access
                </h2>
                <p className="text-[13px] text-muted-foreground">
                  Create credentials so the doctor can manage appointments, prescriptions, and earnings.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11.5px] font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <ShieldCheck className="size-3.5" />
              Doctor role
            </span>
          </div>

          <div className="p-5 sm:p-6">
            <DoctorAccountFields linkableUsers={linkableUsers} mode="create" />
          </div>
        </section>

        {/* Sticky Action Bar */}
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-600/20 bg-card/95 px-5 py-3.5 shadow-[0_14px_36px_-10px_rgb(15_23_42/22%)] backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[12.5px] font-semibold text-foreground">
              {identityDone ? (
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Sparkles className="size-3.5 text-amber-600 dark:text-amber-400" />
              )}
              {requiredReadyCount} of 4 required fields ready
            </span>
            <Link
              className="text-[13px] font-semibold text-muted-foreground transition hover:text-foreground"
              href="/admin/healthcare/doctors"
            >
              Cancel
            </Link>
          </div>

          <button
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0C2E28] px-6 text-[14px] font-semibold text-white shadow-sm transition hover:bg-[#09241F] disabled:opacity-70 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            disabled={submitting}
            type="submit"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Creating doctor…
              </>
            ) : (
              <>
                <Stethoscope className="size-4" />
                Create doctor &amp; account
              </>
            )}
          </button>
        </div>
      </form>

      {/* Right: Sticky Live Card Preview & Readiness Checklist */}
      <aside className="space-y-5 xl:sticky xl:top-24">
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgb(15_23_42/4%),0_10px_28px_-12px_rgb(15_23_42/10%)]">
          <div className="flex items-center justify-between border-b border-border/70 bg-slate-50/75 px-4 py-3 dark:bg-slate-900/45">
            <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Live card preview
            </span>
            <span className="font-mono text-[11.5px] font-semibold text-teal-700 dark:text-teal-400">
              /appointment
            </span>
          </div>

          <div className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full border border-border bg-secondary/70 px-2.5 py-0.5 font-mono text-[11.5px] font-semibold text-foreground">
                Index #{Number.isFinite(parsedOrder) ? parsedOrder : suggestedDisplayOrder}
              </span>
              <div className="flex items-center gap-1.5">
                {isFeatured ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    <Star className="size-3 fill-current" />
                    Featured
                  </span>
                ) : null}
                <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  ACTIVE
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-teal-50 to-emerald-100/60 dark:from-teal-950/60 dark:to-emerald-900/40">
                {previewImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt="Preview avatar"
                    className="size-full object-cover"
                    src={previewImageUrl}
                  />
                ) : (
                  <span className="font-[family-name:var(--font-display-stack)] text-lg font-bold text-teal-800 dark:text-teal-300">
                    {getInitials(name)}
                  </span>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <span className="block truncate text-[11.5px] font-semibold uppercase tracking-[0.08em] text-teal-700 dark:text-teal-400">
                  {selectedDepartment?.name ?? "Select department"}
                </span>
                <h3 className="truncate font-[family-name:var(--font-display-stack)] text-[18px] font-bold leading-tight text-foreground">
                  {name.trim() || "Dr. Full Name"}
                </h3>
                <p className="truncate text-[13px] text-muted-foreground">
                  {designation.trim() || "Consultant"} ·{" "}
                  {specialization.trim() || "Specialization"}
                </p>
              </div>
            </div>

            {qualifications.trim() ? (
              <p className="mt-3 line-clamp-2 text-[12.5px] leading-snug text-muted-foreground">
                {qualifications.trim()}
              </p>
            ) : null}

            <div className="mt-4 space-y-1.5 border-t border-border/70 pt-3 text-[12.5px] text-muted-foreground">
              <div className="flex items-center justify-between gap-2">
                <span>Code</span>
                <code className="font-mono text-[12px] font-semibold text-foreground">
                  {(code.trim() || suggestedCode).toUpperCase()}
                </code>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Experience</span>
                <strong className="font-semibold text-foreground tabular-nums">
                  {Number.isFinite(parsedExperience) && parsedExperience >= 0
                    ? parsedExperience
                    : 0}{" "}
                  yrs
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Chamber</span>
                <strong className="truncate font-semibold text-foreground">
                  {roomLabel.trim() || location.trim() || "Holy Life, Rangpur"}
                </strong>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200/70 bg-emerald-50/55 px-3.5 py-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <span className="text-[12.5px] font-medium text-emerald-900 dark:text-emerald-200">
                Consultation fee
              </span>
              <strong className="font-[family-name:var(--font-display-stack)] text-[20px] font-bold tabular-nums text-[#0C2E28] dark:text-emerald-300">
                ৳{Number.isFinite(parsedFee) && parsedFee >= 0 ? parsedFee.toLocaleString("en-BD") : "0"}
              </strong>
            </div>
          </div>
        </div>

        {/* Checklist Card */}
        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-2xs">
          <h3 className="font-[family-name:var(--font-display-stack)] text-[15px] font-bold text-foreground">
            Setup checklist
          </h3>
          <ul className="mt-3 space-y-2.5 text-[13px]">
            {[
              { label: "Core identity & department", done: identityDone },
              { label: "Chamber & consultation fee", done: chamberDone },
              { label: "Portrait photo or bio", done: bioDone },
              { label: "Portal login credentials", done: false, hint: "Optional now" },
            ].map((item) => (
              <li className="flex items-center gap-2.5" key={item.label}>
                {item.done ? (
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Circle className="size-4 shrink-0 text-muted-foreground/50" />
                )}
                <span
                  className={
                    item.done ? "font-medium text-foreground" : "text-muted-foreground"
                  }
                >
                  {item.label}
                </span>
                {item.hint ? (
                  <span className="ml-auto text-[11px] font-medium text-muted-foreground">
                    {item.hint}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-border/70 bg-secondary/40 p-3 text-[12.5px] leading-relaxed text-muted-foreground">
            <Calendar className="mt-0.5 size-4 shrink-0 text-teal-700 dark:text-teal-400" />
            <span>
              After creating the doctor, you&apos;ll be taken to their profile where you can add
              weekly online &amp; chamber schedules.
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
