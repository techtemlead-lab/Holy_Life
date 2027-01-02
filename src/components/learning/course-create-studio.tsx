"use client";

import Link from "next/link";
import { useId, useMemo, useRef, useState } from "react";
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  GraduationCap,
  ImagePlus,
  Link2,
  Loader2,
  PlayCircle,
  Plus,
  Settings2,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

type CategoryOption = {
  id: string;
  name: string;
  nameBn: string | null;
};

type InstructorOption = {
  id: string;
  name: string;
  nameBn: string | null;
  title: string | null;
  userId: string | null;
};

type DoctorOption = {
  id: string;
  userId: string | null;
  name: string;
  nameBn: string | null;
  specialization: string;
};

type CourseLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "ALL_LEVELS";

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-input bg-background px-3.5 text-[14px] font-medium text-foreground shadow-2xs transition placeholder:font-normal placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15";

const TEXTAREA_CLASS =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-[14px] text-foreground shadow-2xs transition placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-3 focus:ring-emerald-600/15";

const LABEL_CLASS = "block text-[13px] font-semibold text-foreground";

function slugPreview(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(minutes: number, isBn: boolean): string {
  if (!minutes || minutes <= 0) return isBn ? "সময় নির্ধারিত নয়" : "Self-paced";
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (isBn) {
    if (hrs && mins) return `${hrs} ঘণ্টা ${mins} মি.`;
    if (hrs) return `${hrs} ঘণ্টা`;
    return `${mins} মিনিট`;
  }
  if (hrs && mins) return `${hrs}h ${mins}m`;
  if (hrs) return `${hrs}h`;
  return `${mins}m`;
}

function isYoutubeUrl(raw: string): boolean {
  try {
    const host = new URL(raw.trim()).hostname.toLowerCase().replace(/^www\./, "");
    return host === "youtu.be" || host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com";
  } catch {
    return false;
  }
}

function SectionHeader({
  number,
  title,
  subtitle,
  pill,
  done,
}: {
  number: string;
  title: string;
  subtitle: string;
  pill?: string;
  done?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200/70 bg-[#edf9f3] px-5 py-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/35">
      <div className="flex items-center gap-3 min-w-0">
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-lg font-[family-name:var(--font-display-stack)] text-[13px] font-bold text-white shadow-xs",
            done ? "bg-emerald-600" : "bg-[#0c2e28] dark:bg-emerald-800",
          )}
        >
          {done ? <Check className="size-4 stroke-[2.5]" /> : number}
        </span>
        <div className="min-w-0">
          <h2 className="text-[15.5px] font-bold tracking-tight text-foreground leading-snug">
            {title}
          </h2>
          <p className="text-[12.5px] text-muted-foreground leading-snug">{subtitle}</p>
        </div>
      </div>
      {pill ? (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
          {pill}
        </span>
      ) : null}
    </div>
  );
}

const STARTER_OUTCOMES_EN = [
  "Understand core clinical principles and daily management strategies",
  "Recognize warning signs and know when to seek specialist care",
  "Apply practical nutrition, exercise, and lifestyle routines safely",
];

const STARTER_OUTCOMES_BN = [
  "রোগের মূল কারণ ও দৈনন্দিন ব্যবস্থাপনার নিয়মাবলি আয়ত্ত করতে পারবেন",
  "ঝুঁকিপূর্ণ লক্ষণ চিনতে পারবেন এবং কখন চিকিৎসকের পরামর্শ নেবেন তা জানবেন",
  "নিরাপদ খাদ্য, ব্যায়াম ও লাইফস্টাইল পরিকল্পনা অনুসরণ করতে পারবেন",
];

export function CourseCreateStudio({
  locale,
  categories,
  instructors,
  doctorOptions,
  defaultInstructorValue,
  isDoctor,
  canPublish,
  doctorDisplayName,
}: {
  locale: Locale;
  categories: CategoryOption[];
  instructors: InstructorOption[];
  doctorOptions: DoctorOption[];
  defaultInstructorValue: string;
  isDoctor: boolean;
  canPublish: boolean;
  doctorDisplayName?: string;
}) {
  const isBn = locale === "bn";
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  // Core basics
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [instructorValue, setInstructorValue] = useState(defaultInstructorValue);
  const [level, setLevel] = useState<CourseLevel>("ALL_LEVELS");
  const [language, setLanguage] = useState(isBn ? "বাংলা" : "English");
  const [shortDesc, setShortDesc] = useState("");
  const [fullDesc, setFullDesc] = useState("");

  // Outcomes & requirements bullet builder
  const [outcomes, setOutcomes] = useState<string[]>([]);
  const [outcomeInput, setOutcomeInput] = useState("");
  const [requirements, setRequirements] = useState<string[]>([]);
  const [requirementInput, setRequirementInput] = useState("");

  // Media
  const [thumbMode, setThumbMode] = useState<"upload" | "url">("upload");
  const [thumbUrl, setThumbUrl] = useState("");
  const [thumbPreview, setThumbPreview] = useState("");
  const [pickedFile, setPickedFile] = useState<{ name: string; size: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [trailerUrl, setTrailerUrl] = useState("");

  // Pricing & Launch
  const [pricingType, setPricingType] = useState<"free" | "paid">("free");
  const [price, setPrice] = useState("0");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [estimatedMinutes, setEstimatedMinutes] = useState("0");
  const [isFeatured, setIsFeatured] = useState(false);
  const [allowSelfEnrollment, setAllowSelfEnrollment] = useState(true);
  const [certificateEnabled, setCertificateEnabled] = useState(true);
  const [initialStatus, setInitialStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
  const [nextStep, setNextStep] = useState<"content" | "settings">("content");
  const [submitting, setSubmitting] = useState(false);

  const selectedCategoryName = useMemo(() => {
    const match = categories.find((item) => item.id === categoryId);
    if (!match) return isBn ? "ক্যাটাগরি নির্বাচন" : "Uncategorized";
    return isBn ? match.nameBn || match.name : match.name;
  }, [categories, categoryId, isBn]);

  const selectedInstructorName = useMemo(() => {
    if (!instructorValue) return isBn ? "হলি লাইফ একাডেমি" : "Holy Life Academy";
    if (instructorValue.startsWith("doctor:")) {
      const docId = instructorValue.slice("doctor:".length);
      const doc = doctorOptions.find((item) => item.id === docId);
      if (doc) return isBn ? doc.nameBn || doc.name : doc.name;
    }
    const inst = instructors.find((item) => item.id === instructorValue);
    if (inst) return isBn ? inst.nameBn || inst.name : inst.name;
    return isBn ? "হলি লাইফ একাডেমি" : "Holy Life Academy";
  }, [doctorOptions, instructorValue, instructors, isBn]);

  const effectiveSlug = slug.trim() || slugPreview(title) || "new-course";
  const numericPrice = pricingType === "free" ? 0 : Math.max(0, Number(price) || 0);
  const numericCompare = pricingType === "free" ? 0 : Math.max(0, Number(compareAtPrice) || 0);
  const savingsPercent =
    numericCompare > numericPrice && numericPrice > 0
      ? Math.round(((numericCompare - numericPrice) / numericCompare) * 100)
      : 0;

  const trailerIsYoutube = trailerUrl.trim() ? isYoutubeUrl(trailerUrl) : false;

  const basicsDone = title.trim().length >= 3 && Boolean(categoryId);
  const outcomesDone = outcomes.length > 0 || shortDesc.trim().length >= 15;
  const mediaDone = Boolean(thumbPreview);
  const pricingDone = pricingType === "free" || numericPrice > 0;

  const checklist = [
    { label: isBn ? "কোর্সের শিরোনাম" : "Course title", done: title.trim().length >= 3 },
    { label: isBn ? "ক্যাটাগরি নির্বাচিত" : "Category selected", done: Boolean(categoryId) },
    { label: isBn ? "প্রশিক্ষক / ডাক্তার" : "Instructor / Doctor", done: Boolean(instructorValue) },
    { label: isBn ? "কভার থাম্বনেইল" : "Cover thumbnail", done: Boolean(thumbPreview) },
    { label: isBn ? "বিবরণ বা ফলাফল" : "Summary or outcomes", done: outcomesDone },
  ];
  const completedCount = checklist.filter((item) => item.done).length;
  const progressPct = Math.round((completedCount / checklist.length) * 100);

  function addBullet(kind: "outcome" | "requirement") {
    const raw = kind === "outcome" ? outcomeInput : requirementInput;
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (kind === "outcome") {
      setOutcomes((prev) => (prev.includes(cleaned) ? prev : [...prev, cleaned]));
      setOutcomeInput("");
    } else {
      setRequirements((prev) => (prev.includes(cleaned) ? prev : [...prev, cleaned]));
      setRequirementInput("");
    }
  }

  function handleThumbModeChange(next: "upload" | "url") {
    setThumbMode(next);
    if (next === "upload") {
      setThumbUrl("");
      if (urlInputRef.current) urlInputRef.current.value = "";
      if (!pickedFile) setThumbPreview("");
    } else {
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setPickedFile(null);
      setThumbPreview(thumbUrl.trim());
    }
  }

  function applySelectedFile(file: File | undefined) {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (!file) {
      setPickedFile(null);
      setThumbPreview("");
      return;
    }
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;
    setPickedFile({ name: file.name, size: file.size });
    setThumbPreview(nextUrl);
  }

  const levelOptions: Array<{ value: CourseLevel; label: string }> = [
    { value: "BEGINNER", label: isBn ? "শুরু পর্যায়" : "Beginner" },
    { value: "INTERMEDIATE", label: isBn ? "মধ্যম" : "Intermediate" },
    { value: "ADVANCED", label: isBn ? "উচ্চতর" : "Advanced" },
    { value: "ALL_LEVELS", label: isBn ? "সকল স্তর" : "All levels" },
  ];

  const languagePresets = isBn
    ? ["বাংলা", "ইংরেজি", "বাংলা ও ইংরেজি"]
    : ["English", "Bangla", "Bangla & English"];

  const submitLabel =
    nextStep === "content"
      ? initialStatus === "PUBLISHED"
        ? isBn
          ? "প্রকাশ ও মডিউল যোগ করুন"
          : "Publish & Add Modules"
        : isBn
          ? "তৈরি করে মডিউল যোগ করুন"
          : "Create & Add Modules"
      : initialStatus === "PUBLISHED"
        ? isBn
          ? "কোর্স প্রকাশ করুন"
          : "Publish Course"
        : isBn
          ? "কোর্স তৈরি করুন"
          : "Create Course";

  return (
    <form
      action="/api/admin/learning/courses"
      className="space-y-5"
      encType="multipart/form-data"
      method="post"
      onSubmit={() => setSubmitting(true)}
    >
      {/* Hidden state bindings */}
      <input name="level" type="hidden" value={level} />
      <input name="initialStatus" type="hidden" value={canPublish ? initialStatus : "DRAFT"} />
      <input name="nextStep" type="hidden" value={nextStep} />
      <input name="price" type="hidden" value={pricingType === "free" ? "0" : price || "0"} />
      {pricingType === "paid" && compareAtPrice ? (
        <input name="compareAtPrice" type="hidden" value={compareAtPrice} />
      ) : null}
      <textarea
        className="sr-only"
        name={isBn ? "learningOutcomesBn" : "learningOutcomes"}
        readOnly
        tabIndex={-1}
        value={outcomes.join("\n")}
      />
      <textarea
        className="sr-only"
        name={isBn ? "requirementsBn" : "requirements"}
        readOnly
        tabIndex={-1}
        value={requirements.join("\n")}
      />

      {/* Section Jump Bar */}
      <nav
        aria-label={isBn ? "ফর্ম সেকশন নেভিগেশন" : "Course form sections"}
        className="flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-card p-2 shadow-2xs"
      >
        {[
          { id: "course-basics", num: "01", label: isBn ? "মৌলিক তথ্য" : "Basics", done: basicsDone },
          { id: "course-outcomes", num: "02", label: isBn ? "ফলাফল ও প্রস্তুতি" : "Outcomes", done: outcomesDone },
          { id: "course-media", num: "03", label: isBn ? "কভার ও ট্রেইলার" : "Cover & Trailer", done: mediaDone },
          { id: "course-pricing", num: "04", label: isBn ? "মূল্য ও লঞ্চ" : "Pricing & Launch", done: pricingDone },
        ].map((step) => (
          <a
            className="inline-flex items-center gap-2 rounded-lg border border-transparent px-3 py-1.5 text-[12.5px] font-semibold text-foreground transition hover:border-emerald-200 hover:bg-emerald-50/70 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/40"
            href={`#${step.id}`}
            key={step.id}
          >
            <span
              className={cn(
                "inline-flex size-5 items-center justify-center rounded-md text-[10.5px] font-bold",
                step.done
                  ? "bg-emerald-600 text-white"
                  : "bg-secondary text-muted-foreground",
              )}
            >
              {step.done ? <Check className="size-3 stroke-[3]" /> : step.num}
            </span>
            <span>{step.label}</span>
          </a>
        ))}
        {isDoctor && doctorDisplayName ? (
          <span className="ml-auto hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11.5px] font-semibold text-emerald-800 sm:inline-flex dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            <Stethoscope className="size-3.5" />
            {isBn ? `ডাক্তার প্রোফাইল: ${doctorDisplayName}` : `Doctor mode: ${doctorDisplayName}`}
          </span>
        ) : null}
      </nav>

      {/* Main 2-Column Studio Grid */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* LEFT 8 COLUMNS */}
        <div className="space-y-6 xl:col-span-8">
          {/* SECTION 01: Basics */}
          <section
            className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-xs"
            id="course-basics"
          >
            <SectionHeader
              done={basicsDone}
              number="01"
              pill={isBn ? "পাবলিক ক্যাটালগে দৃশ্যমান" : "Visible on Public Catalog"}
              subtitle={
                isBn
                  ? "বাংলা মোডে শুধু বাংলা তথ্য দিন। পরবর্তীতে EN বাটনে ইংরেজি যোগ করা যাবে।"
                  : "Set course title, category, doctor/instructor, difficulty level, and description."
              }
              title={isBn ? "কোর্সের মৌলিক তথ্য" : "Course Basics & Classification"}
            />

            <div className="space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className={LABEL_CLASS} htmlFor="course-title-input">
                    {isBn ? "কোর্সের শিরোনাম *" : "Course title *"}
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="course-title-input"
                    maxLength={160}
                    name={isBn ? "titleBn" : "title"}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      isBn
                        ? "যেমন: ডায়াবেটিস নিয়ন্ত্রণ ও লাইফস্টাইল"
                        : "e.g., Clinical Diabetes Management & Nutrition"
                    }
                    required
                    value={title}
                  />
                  <p className="mt-1.5 text-[12px] text-muted-foreground">
                    {isBn ? "লিংক প্রিভিউ: " : "URL preview: "}
                    <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11.5px] text-foreground">
                      /courses/{effectiveSlug}
                    </code>
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS} htmlFor="course-category">
                      {isBn ? "ক্যাটাগরি *" : "Category *"}
                    </label>
                    <Link
                      className="text-[11.5px] font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                      href="/admin/learning/courses/categories"
                    >
                      {isBn ? "+ নতুন ক্যাটাগরি" : "+ Manage"}
                    </Link>
                  </div>
                  <select
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="course-category"
                    name="categoryId"
                    onChange={(e) => setCategoryId(e.target.value)}
                    required
                    value={categoryId}
                  >
                    <option value="">{isBn ? "ক্যাটাগরি নির্বাচন করুন" : "Select category"}</option>
                    {categories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {isBn ? item.nameBn || item.name : item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS} htmlFor="course-instructor">
                      {isBn ? "প্রশিক্ষক / ডাক্তার" : "Instructor / Doctor"}
                    </label>
                    {isDoctor ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                        {isBn ? "আপনার সাথে যুক্ত" : "Auto-linked"}
                      </span>
                    ) : null}
                  </div>
                  <select
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="course-instructor"
                    name="instructorId"
                    onChange={(e) => setInstructorValue(e.target.value)}
                    value={instructorValue}
                  >
                    <option value="">{isBn ? "হলি লাইফ একাডেমি" : "Holy Life Academy"}</option>
                    {instructors.length > 0 ? (
                      <optgroup label={isBn ? "প্রশিক্ষকবৃন্দ" : "Instructors"}>
                        {instructors.map((item) => (
                          <option key={item.id} value={item.id}>
                            {isBn ? item.nameBn || item.name : item.name}
                            {item.title ? ` — ${item.title}` : ""}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                    {doctorOptions.length > 0 ? (
                      <optgroup label={isBn ? "ডাক্তারগণ (স্বয়ংক্রিয়ভাবে যুক্ত হবে)" : "Doctors (auto-sync as instructor)"}>
                        {doctorOptions.map((doc) => (
                          <option key={doc.id} value={`doctor:${doc.id}`}>
                            {isBn ? doc.nameBn || doc.name : doc.name} — {doc.specialization}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className={LABEL_CLASS} htmlFor="course-slug">
                    {isBn ? "কাস্টম ইউআরএল স্লাগ (ঐচ্ছিক)" : "Custom URL slug (optional)"}
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 font-mono text-[13px]")}
                    id="course-slug"
                    maxLength={120}
                    name="slug"
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder={isBn ? "ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে তৈরি হবে" : "leave-blank-to-auto-generate"}
                    value={slug}
                  />
                </div>

                <div>
                  <span className={LABEL_CLASS}>{isBn ? "কোর্সের স্তর" : "Difficulty level"}</span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {levelOptions.map((option) => (
                      <button
                        className={cn(
                          "h-10 rounded-lg border px-2 text-[12px] font-semibold transition",
                          level === option.value
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800 shadow-2xs dark:bg-emerald-950/60 dark:text-emerald-200"
                            : "border-border bg-background text-muted-foreground hover:text-foreground",
                        )}
                        key={option.value}
                        onClick={() => setLevel(option.value)}
                        type="button"
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor="course-language">
                    {isBn ? "পাঠদানের ভাষা" : "Teaching language"}
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5")}
                    id="course-language"
                    maxLength={60}
                    name="language"
                    onChange={(e) => setLanguage(e.target.value)}
                    value={language}
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {languagePresets.map((preset) => (
                      <button
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition",
                          language === preset
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "border-border text-muted-foreground hover:text-foreground",
                        )}
                        key={preset}
                        onClick={() => setLanguage(preset)}
                        type="button"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className={LABEL_CLASS} htmlFor="course-short-desc">
                      {isBn ? "সংক্ষিপ্ত বিবরণ" : "Short description"}
                    </label>
                    <span className="text-[11.5px] tabular-nums text-muted-foreground">
                      {shortDesc.length} / 500
                    </span>
                  </div>
                  <textarea
                    className={cn(TEXTAREA_CLASS, "mt-1.5")}
                    id="course-short-desc"
                    maxLength={500}
                    name={isBn ? "shortDescriptionBn" : "shortDescription"}
                    onChange={(e) => setShortDesc(e.target.value)}
                    placeholder={
                      isBn
                        ? "কোর্স কার্ডে দেখানো ২ লাইনের সংক্ষিপ্ত পরিচিতি"
                        : "Brief 1–2 sentence summary shown on the public course catalog card"
                    }
                    rows={2}
                    value={shortDesc}
                  />
                </div>

                <div className="md:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className={LABEL_CLASS} htmlFor="course-full-desc">
                      {isBn ? "বিস্তারিত বিবরণ" : "Full course description"}
                    </label>
                    <span className="text-[11.5px] tabular-nums text-muted-foreground">
                      {fullDesc.length} / 10000
                    </span>
                  </div>
                  <textarea
                    className={cn(TEXTAREA_CLASS, "mt-1.5")}
                    id="course-full-desc"
                    maxLength={10000}
                    name={isBn ? "descriptionBn" : "description"}
                    onChange={(e) => setFullDesc(e.target.value)}
                    placeholder={
                      isBn
                        ? "কোর্সটি কাদের জন্য এবং কী কী শেখানো হবে তা বিস্তারিত লিখুন"
                        : "Explain what learners will master, clinical context, and who should enroll"
                    }
                    rows={5}
                    value={fullDesc}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 02: Outcomes & Requirements */}
          <section
            className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-xs"
            id="course-outcomes"
          >
            <SectionHeader
              done={outcomesDone}
              number="02"
              subtitle={
                isBn
                  ? "শিক্ষার্থীরা এই কোর্স থেকে কী শিখবেন এবং কী প্রস্তুতি প্রয়োজন তা পয়েন্ট আকারে দিন।"
                  : "Add clear bullet points for what students will learn and any prerequisites."
              }
              title={isBn ? "শেখার ফলাফল ও প্রয়োজনীয় প্রস্তুতি" : "Learning Outcomes & Requirements"}
            />

            <div className="grid grid-cols-1 gap-6 p-5 sm:p-6 md:grid-cols-2">
              {/* Outcomes */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className={LABEL_CLASS}>
                    {isBn ? "শেখার ফলাফল" : "What learners will learn"}
                  </span>
                  <button
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    onClick={() => {
                      const starter = isBn ? STARTER_OUTCOMES_BN : STARTER_OUTCOMES_EN;
                      setOutcomes((prev) => [...new Set([...prev, ...starter])]);
                    }}
                    type="button"
                  >
                    <Sparkles className="size-3" />
                    {isBn ? "নমুনা যোগ" : "Add examples"}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    className={INPUT_CLASS}
                    onChange={(e) => setOutcomeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addBullet("outcome");
                      }
                    }}
                    placeholder={isBn ? "একটি ফলাফল লিখে Enter চাপুন" : "Type an outcome & press Enter"}
                    value={outcomeInput}
                  />
                  <button
                    aria-label={isBn ? "ফলাফল যোগ করুন" : "Add outcome"}
                    className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-emerald-600 bg-emerald-600 px-3.5 text-white hover:bg-emerald-700"
                    onClick={() => addBullet("outcome")}
                    type="button"
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
                <div className="space-y-1.5">
                  {outcomes.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border bg-muted/30 px-3.5 py-3 text-[12.5px] text-muted-foreground">
                      {isBn ? "এখনও কোনো ফলাফল যোগ করা হয়নি।" : "No outcomes added yet."}
                    </p>
                  ) : (
                    outcomes.map((item, idx) => (
                      <div
                        className="flex items-start justify-between gap-2 rounded-lg border border-border/80 bg-secondary/35 px-3 py-2 text-[13px]"
                        key={`${idx}-${item}`}
                      >
                        <span className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                          <span>{item}</span>
                        </span>
                        <button
                          aria-label="Remove outcome"
                          className="rounded p-0.5 text-muted-foreground hover:text-rose-600"
                          onClick={() => setOutcomes((prev) => prev.filter((_, i) => i !== idx))}
                          type="button"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Requirements */}
              <div className="space-y-3">
                <span className={LABEL_CLASS}>
                  {isBn ? "প্রয়োজনীয় প্রস্তুতি (ঐচ্ছিক)" : "Requirements (optional)"}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    className={INPUT_CLASS}
                    onChange={(e) => setRequirementInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addBullet("requirement");
                      }
                    }}
                    placeholder={isBn ? "যেমন: স্মার্টফোন ও ইন্টারনেট" : "e.g., Basic smartphone & internet"}
                    value={requirementInput}
                  />
                  <button
                    aria-label={isBn ? "প্রস্তুতি যোগ করুন" : "Add requirement"}
                    className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary px-3.5 text-foreground hover:bg-muted"
                    onClick={() => addBullet("requirement")}
                    type="button"
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
                <div className="space-y-1.5">
                  {requirements.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border bg-muted/30 px-3.5 py-3 text-[12.5px] text-muted-foreground">
                      {isBn ? "কোনো বিশেষ পূর্বশর্ত না থাকলে ফাঁকা রাখুন।" : "Leave empty if open to everyone."}
                    </p>
                  ) : (
                    requirements.map((item, idx) => (
                      <div
                        className="flex items-start justify-between gap-2 rounded-lg border border-border/80 bg-secondary/35 px-3 py-2 text-[13px]"
                        key={`${idx}-${item}`}
                      >
                        <span className="flex items-start gap-2">
                          <Circle className="mt-1 size-2.5 shrink-0 fill-emerald-500 text-emerald-500" />
                          <span>{item}</span>
                        </span>
                        <button
                          aria-label="Remove requirement"
                          className="rounded p-0.5 text-muted-foreground hover:text-rose-600"
                          onClick={() => setRequirements((prev) => prev.filter((_, i) => i !== idx))}
                          type="button"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 03: Cover & Trailer */}
          <section
            className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-xs"
            id="course-media"
          >
            <SectionHeader
              done={mediaDone}
              number="03"
              subtitle={
                isBn
                  ? "১৬:৯ অনুপাতের কভার ছবি আপলোড করুন অথবা HTTPS লিংক দিন।"
                  : "Upload a 16:9 cover thumbnail or paste an HTTPS image link, plus an optional YouTube intro."
              }
              title={isBn ? "কভার থাম্বনেইল ও ইন্ট্রো ট্রেইলার" : "Cover Thumbnail & Intro Trailer"}
            />

            <div className="space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={LABEL_CLASS}>{isBn ? "থাম্বনেইল সোর্স" : "Thumbnail source"}</span>
                <div className="inline-flex rounded-xl border border-border bg-muted/60 p-1">
                  <button
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition",
                      thumbMode === "upload"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => handleThumbModeChange("upload")}
                    type="button"
                  >
                    <Upload className="size-3.5" />
                    {isBn ? "ছবি আপলোড" : "Upload Image"}
                  </button>
                  <button
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition",
                      thumbMode === "url"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => handleThumbModeChange("url")}
                    type="button"
                  >
                    <Link2 className="size-3.5" />
                    {isBn ? "ইমেজ লিংক" : "Image URL"}
                  </button>
                </div>
              </div>

              <div className={cn("space-y-2", thumbMode !== "upload" && "hidden")}>
                <label
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition",
                    dragging
                      ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                      : "border-border bg-muted/25 hover:border-emerald-500/60 hover:bg-emerald-50/30",
                  )}
                  htmlFor={fileInputId}
                  onDragLeave={() => setDragging(false)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file && fileInputRef.current) {
                      const dt = new DataTransfer();
                      dt.items.add(file);
                      fileInputRef.current.files = dt.files;
                      applySelectedFile(file);
                    }
                  }}
                >
                  <div className="flex size-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                    <ImagePlus className="size-6" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-[13.5px] font-semibold text-foreground">
                      {isBn ? "ছবি এখানে ছাড়ুন বা ব্রাউজ করতে ক্লিক করুন" : "Drop cover photo here or click to browse"}
                    </p>
                    <p className="text-[12px] text-muted-foreground">
                      {isBn ? "JPG, PNG, WebP · সর্বোচ্চ ৫ MB · ১৬:৯ অনুপাত" : "JPG, PNG, WebP · Max 5 MB · 16:9 recommended"}
                    </p>
                  </div>
                </label>
                <input
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  id={fileInputId}
                  name="thumbnailFile"
                  onChange={(e) => applySelectedFile(e.target.files?.[0])}
                  ref={fileInputRef}
                  type="file"
                />
                {pickedFile ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-[12.5px] font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <span className="truncate">
                      {pickedFile.name} ({formatBytes(pickedFile.size)})
                    </span>
                    <button
                      className="rounded p-1 hover:bg-emerald-200/60"
                      onClick={() => {
                        if (fileInputRef.current) fileInputRef.current.value = "";
                        applySelectedFile(undefined);
                      }}
                      type="button"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ) : null}
              </div>

              <div className={cn("space-y-1.5", thumbMode !== "url" && "hidden")}>
                <label className={LABEL_CLASS} htmlFor="course-thumb-url">
                  {isBn ? "থাম্বনেইল HTTPS লিংক" : "Thumbnail HTTPS URL"}
                </label>
                <input
                  className={INPUT_CLASS}
                  id="course-thumb-url"
                  maxLength={2000}
                  name="thumbnailUrl"
                  onChange={(e) => {
                    const next = e.target.value;
                    setThumbUrl(next);
                    setThumbPreview(next.trim());
                  }}
                  placeholder="https://example.com/course-cover.jpg"
                  ref={urlInputRef}
                  type="text"
                  value={thumbUrl}
                />
              </div>

              <div className="border-t border-border/70 pt-4">
                <label className={LABEL_CLASS} htmlFor="course-trailer-url">
                  <PlayCircle className="mr-1.5 inline size-4 text-emerald-600" />
                  {isBn ? "ইন্ট্রো / ট্রেইলার ভিডিও লিংক (ঐচ্ছিক)" : "Trailer / intro video URL (optional)"}
                </label>
                <input
                  className={cn(INPUT_CLASS, "mt-1.5")}
                  id="course-trailer-url"
                  maxLength={1000}
                  name="trailerUrl"
                  onChange={(e) => setTrailerUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                  type="url"
                  value={trailerUrl}
                />
                {trailerIsYoutube ? (
                  <p className="mt-1.5 text-[12px] font-medium text-emerald-700 dark:text-emerald-400">
                    {isBn
                      ? "✓ ইউটিউব লিংক শনাক্ত হয়েছে — আমাদের নিজস্ব প্লেয়ারে চলবে।"
                      : "✓ YouTube intro detected — plays cleanly in the Holy Life native player."}
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          {/* SECTION 04: Pricing, Enrollment & Launch */}
          <section
            className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-xs"
            id="course-pricing"
          >
            <SectionHeader
              done={pricingDone}
              number="04"
              subtitle={
                isBn
                  ? "কোর্সের মূল্য, সময়সীমা, সার্টিফিকেট এবং প্রকাশের ধরন নির্বাচন করুন।"
                  : "Configure free or paid pricing, enrollment options, and what happens right after creation."
              }
              title={isBn ? "মূল্য, এনরোলমেন্ট ও লঞ্চ সেটিংস" : "Pricing, Enrollment & Launch"}
            />

            <div className="space-y-5 p-5 sm:p-6">
              {/* Free vs Paid toggle */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={LABEL_CLASS}>{isBn ? "কোর্সের ধরন" : "Pricing model"}</span>
                  <div className="inline-flex rounded-xl border border-border bg-muted/60 p-1">
                    <button
                      className={cn(
                        "rounded-lg px-4 py-1.5 text-[12.5px] font-semibold transition",
                        pricingType === "free"
                          ? "bg-card text-emerald-700 shadow-2xs dark:text-emerald-300"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                      onClick={() => setPricingType("free")}
                      type="button"
                    >
                      {isBn ? "ফ্রি কোর্স" : "Free course"}
                    </button>
                    <button
                      className={cn(
                        "rounded-lg px-4 py-1.5 text-[12.5px] font-semibold transition",
                        pricingType === "paid"
                          ? "bg-card text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                      onClick={() => {
                        setPricingType("paid");
                        if (Number(price) <= 0) setPrice("990");
                      }}
                      type="button"
                    >
                      {isBn ? "পেইড কোর্স (BDT)" : "Paid course (BDT)"}
                    </button>
                  </div>
                </div>

                {pricingType === "paid" ? (
                  <div className="grid grid-cols-1 gap-4 rounded-xl border border-border/80 bg-secondary/25 p-4 sm:grid-cols-2">
                    <div>
                      <label className={LABEL_CLASS} htmlFor="course-price">
                        {isBn ? "বিক্রয় মূল্য (টাকা) *" : "Sale price (BDT) *"}
                      </label>
                      <input
                        className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                        id="course-price"
                        min="1"
                        onChange={(e) => setPrice(e.target.value)}
                        step="0.01"
                        type="number"
                        value={price}
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <label className={LABEL_CLASS} htmlFor="course-compare">
                          {isBn ? "পূর্বের মূল্য (ঐচ্ছিক)" : "Compare-at price (optional)"}
                        </label>
                        {savingsPercent > 0 ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                            {isBn ? `${savingsPercent}% ছাড়` : `Save ${savingsPercent}%`}
                          </span>
                        ) : null}
                      </div>
                      <input
                        className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                        id="course-compare"
                        min="0"
                        onChange={(e) => setCompareAtPrice(e.target.value)}
                        placeholder={isBn ? "যেমন: ১৫০০" : "e.g., 1500"}
                        step="0.01"
                        type="number"
                        value={compareAtPrice}
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Duration */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS} htmlFor="course-duration">
                    {isBn ? "আনুমানিক সময় (মিনিট)" : "Estimated duration (minutes)"}
                  </label>
                  <input
                    className={cn(INPUT_CLASS, "mt-1.5 tabular-nums")}
                    id="course-duration"
                    min="0"
                    name="estimatedMinutes"
                    onChange={(e) => setEstimatedMinutes(e.target.value)}
                    type="number"
                    value={estimatedMinutes}
                  />
                  <p className="mt-1 text-[11.5px] text-muted-foreground">
                    {formatDuration(Number(estimatedMinutes) || 0, isBn)}
                  </p>
                </div>
              </div>

              {/* Toggle cards */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-secondary/25 p-3 transition hover:border-emerald-300">
                  <input
                    checked={allowSelfEnrollment}
                    className="mt-0.5 size-4 accent-emerald-600"
                    name="allowSelfEnrollment"
                    onChange={(e) => setAllowSelfEnrollment(e.target.checked)}
                    type="checkbox"
                    value="true"
                  />
                  <span className="text-[12.5px]">
                    <strong className="block font-semibold text-foreground">
                      {isBn ? "নিজে ভর্তি (Self enroll)" : "Self enrollment"}
                    </strong>
                    <span className="text-muted-foreground">
                      {isBn ? "অনলাইনে ভর্তি চালু" : "Learners can join online"}
                    </span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-secondary/25 p-3 transition hover:border-emerald-300">
                  <input
                    checked={certificateEnabled}
                    className="mt-0.5 size-4 accent-emerald-600"
                    name="certificateEnabled"
                    onChange={(e) => setCertificateEnabled(e.target.checked)}
                    type="checkbox"
                    value="true"
                  />
                  <span className="text-[12.5px]">
                    <strong className="block font-semibold text-foreground">
                      {isBn ? "সার্টিফিকেট" : "Certificate"}
                    </strong>
                    <span className="text-muted-foreground">
                      {isBn ? "কোর্স শেষে সার্টিফিকেট" : "Award on completion"}
                    </span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-secondary/25 p-3 transition hover:border-emerald-300">
                  <input
                    checked={isFeatured}
                    className="mt-0.5 size-4 accent-emerald-600"
                    name="isFeatured"
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    type="checkbox"
                    value="true"
                  />
                  <span className="text-[12.5px]">
                    <strong className="block font-semibold text-foreground">
                      {isBn ? "ফিচার্ড কোর্স" : "Featured"}
                    </strong>
                    <span className="text-muted-foreground">
                      {isBn ? "হোম ও ক্যাটালগে হাইলাইট" : "Highlight on catalog"}
                    </span>
                  </span>
                </label>
              </div>

              {/* Launch Status + Next Step */}
              <div className="grid grid-cols-1 gap-4 border-t border-border/70 pt-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <span className={LABEL_CLASS}>
                    {isBn ? "প্রাথমিক স্ট্যাটাস" : "Initial status"}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      className={cn(
                        "rounded-xl border p-3 text-left transition",
                        initialStatus === "DRAFT"
                          ? "border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/50"
                          : "border-border bg-background hover:bg-muted/40",
                      )}
                      onClick={() => setInitialStatus("DRAFT")}
                      type="button"
                    >
                      <strong className="block text-[12.5px] font-semibold text-foreground">
                        {isBn ? "খসড়া (Draft)" : "Save as Draft"}
                      </strong>
                      <span className="text-[11px] text-muted-foreground">
                        {isBn ? "আগে মডিউল সাজান" : "Add videos first"}
                      </span>
                    </button>
                    {canPublish ? (
                      <button
                        className={cn(
                          "rounded-xl border p-3 text-left transition",
                          initialStatus === "PUBLISHED"
                            ? "border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/50"
                            : "border-border bg-background hover:bg-muted/40",
                        )}
                        onClick={() => setInitialStatus("PUBLISHED")}
                        type="button"
                      >
                        <strong className="block text-[12.5px] font-semibold text-foreground">
                          {isBn ? "প্রকাশ করুন (Live)" : "Publish Live"}
                        </strong>
                        <span className="text-[11px] text-muted-foreground">
                          {isBn ? "এখনই পাবলিক হবে" : "Visible immediately"}
                        </span>
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className={LABEL_CLASS}>
                    {isBn ? "তৈরি হওয়ার পর" : "After creating"}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      className={cn(
                        "rounded-xl border p-3 text-left transition",
                        nextStep === "content"
                          ? "border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/50"
                          : "border-border bg-background hover:bg-muted/40",
                      )}
                      onClick={() => setNextStep("content")}
                      type="button"
                    >
                      <strong className="flex items-center gap-1 text-[12.5px] font-semibold text-foreground">
                        <Video className="size-3.5 text-emerald-600" />
                        {isBn ? "মডিউল ও ভিডিও" : "Add Modules"}
                      </strong>
                      <span className="text-[11px] text-muted-foreground">
                        {isBn ? "সরাসরি কনটেন্ট স্টুডিও" : "Recommended"}
                      </span>
                    </button>
                    <button
                      className={cn(
                        "rounded-xl border p-3 text-left transition",
                        nextStep === "settings"
                          ? "border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/50"
                          : "border-border bg-background hover:bg-muted/40",
                      )}
                      onClick={() => setNextStep("settings")}
                      type="button"
                    >
                      <strong className="flex items-center gap-1 text-[12.5px] font-semibold text-foreground">
                        <Settings2 className="size-3.5 text-muted-foreground" />
                        {isBn ? "কোর্স সেটিংস" : "Course Page"}
                      </strong>
                      <span className="text-[11px] text-muted-foreground">
                        {isBn ? "ওভারভিউ দেখুন" : "Manage details"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT 4 COLUMNS: STICKY LIVE PREVIEW & SUBMIT */}
        <aside className="space-y-4 xl:sticky xl:top-20 xl:col-span-4">
          {/* Live Public Catalog Card Preview */}
          <div className="overflow-hidden rounded-2xl border border-border/85 bg-card shadow-sm">
            <div className="flex items-center justify-between border-b border-border/70 bg-muted/35 px-4 py-2.5">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-muted-foreground">
                {isBn ? "লাইভ ক্যাটালগ প্রিভিউ" : "Live Catalog Preview"}
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                  initialStatus === "PUBLISHED" && canPublish
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
                )}
              >
                {initialStatus === "PUBLISHED" && canPublish
                  ? isBn ? "প্রকাশিত" : "Published"
                  : isBn ? "খসড়া" : "Draft"}
              </span>
            </div>

            <div className="p-4">
              <div className="overflow-hidden rounded-xl border border-border/80 bg-background">
                <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-[#0c2e28] to-emerald-800">
                  {thumbPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt={title || "Course cover preview"}
                      className="h-full w-full object-cover"
                      src={thumbPreview}
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-emerald-100/80">
                      <BookOpen className="size-8" />
                      <span className="text-[11.5px] font-medium">
                        {isBn ? "কভার থাম্বনেইল প্রিভিউ" : "16:9 cover thumbnail"}
                      </span>
                    </div>
                  )}
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10.5px] font-bold text-[#0c2e28] shadow-xs">
                    {selectedCategoryName}
                  </span>
                </div>

                <div className="space-y-2.5 p-3.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    <span className="rounded bg-secondary px-1.5 py-0.5 text-foreground">
                      {levelOptions.find((l) => l.value === level)?.label}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3" />
                      {formatDuration(Number(estimatedMinutes) || 0, isBn)}
                    </span>
                    {certificateEnabled ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                        <Award className="size-3" />
                        {isBn ? "সার্টিফিকেট" : "Cert"}
                      </span>
                    ) : null}
                  </div>

                  <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-foreground">
                    {title.trim() || (isBn ? "আপনার কোর্সের শিরোনাম" : "Your Course Title")}
                  </h3>

                  <p className="line-clamp-2 text-[12px] text-muted-foreground">
                    {shortDesc.trim() ||
                      (isBn
                        ? "সংক্ষিপ্ত বিবরণ এখানে দেখানো হবে।"
                        : "Short course description will appear here on the catalog card.")}
                  </p>

                  <div className="flex items-center justify-between border-t border-border/70 pt-2.5">
                    <span className="truncate text-[12px] font-medium text-foreground">
                      {selectedInstructorName}
                    </span>
                    <div className="shrink-0 text-right">
                      {pricingType === "free" || numericPrice <= 0 ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11.5px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                          {isBn ? "ফ্রি" : "Free"}
                        </span>
                      ) : (
                        <div className="flex items-baseline gap-1.5">
                          {numericCompare > numericPrice ? (
                            <span className="text-[11px] text-muted-foreground line-through tabular-nums">
                              ৳{numericCompare}
                            </span>
                          ) : null}
                          <strong className="text-[14px] font-bold tabular-nums text-foreground">
                            ৳{numericPrice}
                          </strong>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Launch Readiness Checklist + Primary CTA */}
          <div className="space-y-4 rounded-2xl border border-border/85 bg-card p-4 shadow-sm">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[12.5px]">
                <strong className="font-semibold text-foreground">
                  {isBn ? "প্রস্তুতি চেকলিস্ট" : "Launch readiness"}
                </strong>
                <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {completedCount}/{checklist.length}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <ul className="space-y-1.5 pt-1">
                {checklist.map((item) => (
                  <li className="flex items-center gap-2 text-[12.5px]" key={item.label}>
                    {item.done ? (
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Circle className="size-4 shrink-0 text-muted-foreground/60" />
                    )}
                    <span className={item.done ? "font-medium text-foreground" : "text-muted-foreground"}>
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-[14px] font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={submitting}
              type="submit"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <GraduationCap className="size-4" />
              )}
              <span>{submitting ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Creating...") : submitLabel}</span>
            </button>
          </div>
        </aside>
      </div>
    </form>
  );
}
