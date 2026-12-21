"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Search,
  ShieldCheck,
} from "lucide-react";
import type {
  PublicCertificateVerificationResult,
  PublicVerifiedCertificate,
} from "@/lib/learning/certificate";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

function formatIssuedDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Dhaka",
    });
  } catch {
    return iso;
  }
}

function getBatchYear(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      year: "numeric",
      timeZone: "Asia/Dhaka",
    });
  } catch {
    return String(new Date().getFullYear());
  }
}

function CertificateVisualPreview({
  certificate,
  isBn,
}: {
  certificate: PublicVerifiedCertificate;
  isBn: boolean;
}) {
  const courseTitle =
    isBn && certificate.courseTitleBn ? certificate.courseTitleBn : certificate.courseTitle;
  const instructorName =
    isBn && certificate.instructorNameBn
      ? certificate.instructorNameBn
      : certificate.instructorName;
  const instructorTitle =
    (isBn && certificate.instructorTitleBn
      ? certificate.instructorTitleBn
      : certificate.instructorTitle) || "Instructor, Holy Life Academy";

  const issuedLabel = formatIssuedDate(certificate.issuedAt);
  const batchYear = getBatchYear(certificate.issuedAt);
  const outcomes = certificate.learningOutcomes.filter(Boolean).slice(0, 3);
  const summaryBits: string[] = [];
  if (certificate.totalLessons > 0) summaryBits.push(`${certificate.totalLessons} lessons`);
  if (certificate.totalQuizzes > 0) {
    summaryBits.push(`${certificate.totalQuizzes} quiz${certificate.totalQuizzes === 1 ? "" : "zes"}`);
  }
  if (certificate.totalAssignments > 0) {
    summaryBits.push(
      `${certificate.totalAssignments} required task${certificate.totalAssignments === 1 ? "" : "s"}`,
    );
  }

  return (
    <div className="w-full overflow-x-auto pb-2">
      <div
        className="relative mx-auto w-full min-w-[680px] max-w-[920px] overflow-hidden bg-white shadow-xl"
        style={{ aspectRatio: "842 / 595" }}
      >
        {/* Crisp outer slate border & subtle inner hairline */}
        <div className="pointer-events-none absolute inset-[2.1%] border border-slate-400/90" />
        <div className="pointer-events-none absolute inset-[2.7%] border border-slate-200" />

        {/* Bottom-Right 3 Curved Diagonal Teal Ribbons */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-[2.1%] h-[95.8%] w-[95.8%]"
          preserveAspectRatio="none"
          viewBox="0 0 806 559"
        >
          <path
            d="M 628 565 L 748 450 Q 768 430 788 452 L 820 486"
            fill="none"
            stroke="#14b8a6"
            strokeLinecap="round"
            strokeWidth="18"
          />
          <path
            d="M 668 565 L 752 484 Q 770 466 790 486 L 820 516"
            fill="none"
            stroke="#0d9488"
            strokeLinecap="round"
            strokeWidth="16"
          />
          <path
            d="M 708 565 L 756 518 Q 774 500 794 519 L 820 545"
            fill="none"
            stroke="#0f766e"
            strokeLinecap="round"
            strokeWidth="14"
          />
        </svg>

        {/* Main Content Canvas */}
        <div className="relative z-10 flex h-full flex-col justify-between px-[7%] py-[6.5%]">
          {/* Top Row: Title + Medal (left) | Laurel Crest + Batch Pill (right) */}
          <div className="flex items-start justify-between gap-4">
            <div className="pt-[1.5%]">
              <div className="flex items-center gap-3">
                <h2
                  className="text-[clamp(1.75rem,4.2vw,2.65rem)] font-extrabold leading-none tracking-wide"
                  style={{ color: "#0f766e" }}
                >
                  CERTIFICATE
                </h2>
                {/* Gold Rosette Award Medal with Crimson Ribbon Tails */}
                <svg
                  aria-hidden="true"
                  className="h-[clamp(2.4rem,5.2vw,3.5rem)] w-[clamp(2.4rem,5.2vw,3.5rem)] shrink-0"
                  viewBox="0 0 64 72"
                >
                  <path d="M22 36 L14 66 L24 60 L30 68 L33 38 Z" fill="#961b25" />
                  <path d="M31 38 L34 68 L40 60 L50 66 L42 36 Z" fill="#c22a35" />
                  <g fill="#b07a1e">
                    {Array.from({ length: 12 }).map((_, i) => {
                      const a = (i * Math.PI * 2) / 12;
                      return (
                        <circle
                          cx={32 + Math.cos(a) * 18}
                          cy={26 + Math.sin(a) * 18}
                          key={i}
                          r="6"
                        />
                      );
                    })}
                  </g>
                  <circle cx="32" cy="26" fill="#d09d30" r="20" />
                  <circle cx="32" cy="26" fill="#e8c059" r="16" stroke="#b07a1e" strokeWidth="1" />
                  <path
                    d="M32 16 L34.9 22 L41.5 22.9 L36.7 27.5 L37.9 34 L32 30.8 L26.1 34 L27.3 27.5 L22.5 22.9 L29.1 22 Z"
                    fill="#ffffff"
                  />
                </svg>
              </div>
              <p
                className="mt-1.5 text-[clamp(0.75rem,1.8vw,1.15rem)] font-bold tracking-wide"
                style={{ color: "#0f766e" }}
              >
                OF COMPLETION WITH EXCELLENCE
              </p>
            </div>

            {/* Top-Right Golden Laurel Wreath + Logo + Batch Year Pill */}
            <div className="flex shrink-0 flex-col items-center">
              <div className="relative flex h-[clamp(5.2rem,11vw,7.4rem)] w-[clamp(6rem,13vw,8.6rem)] items-center justify-center">
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  viewBox="0 0 140 120"
                >
                  {/* 3 Arched Gold Stars */}
                  <path
                    d="M70 4 L72.6 10 L79 10.6 L74.2 14.8 L75.6 21 L70 17.6 L64.4 21 L65.8 14.8 L61 10.6 L67.4 10 Z"
                    fill="#d09d30"
                  />
                  <path
                    d="M44 13 L45.8 17 L50.2 17.4 L46.9 20.2 L47.8 24.4 L44 22.2 L40.2 24.4 L41.1 20.2 L37.8 17.4 L42.2 17 Z"
                    fill="#e8c059"
                  />
                  <path
                    d="M96 13 L97.8 17 L102.2 17.4 L98.9 20.2 L99.8 24.4 L96 22.2 L92.2 24.4 L93.1 20.2 L89.8 17.4 L94.2 17 Z"
                    fill="#e8c059"
                  />
                  {/* Curved Wreath Stems */}
                  <path
                    d="M 50 108 C 18 92 14 50 38 30"
                    fill="none"
                    stroke="#b07a1e"
                    strokeWidth="2"
                  />
                  <path
                    d="M 90 108 C 122 92 126 50 102 30"
                    fill="none"
                    stroke="#b07a1e"
                    strokeWidth="2"
                  />
                  {/* Symmetrical Golden Leaves */}
                  {[
                    [44, 102, -160],
                    [32, 92, -135],
                    [24, 78, -110],
                    [22, 62, -85],
                    [25, 47, -60],
                    [33, 35, -35],
                  ].map(([lx, ly, rot], idx) => (
                    <g key={`l-${idx}`} transform={`translate(${lx},${ly}) rotate(${rot})`}>
                      <ellipse cx="0" cy="-7" fill="#d09d30" rx="3.8" ry="8" />
                      <ellipse cx="5" cy="4" fill="#b07a1e" rx="3" ry="6.5" transform="rotate(42)" />
                    </g>
                  ))}
                  {[
                    [96, 102, 160],
                    [108, 92, 135],
                    [116, 78, 110],
                    [118, 62, 85],
                    [115, 47, 60],
                    [107, 35, 35],
                  ].map(([rx, ry, rot], idx) => (
                    <g key={`r-${idx}`} transform={`translate(${rx},${ry}) rotate(${rot})`}>
                      <ellipse cx="0" cy="-7" fill="#d09d30" rx="3.8" ry="8" />
                      <ellipse cx="-5" cy="4" fill="#b07a1e" rx="3" ry="6.5" transform="rotate(-42)" />
                    </g>
                  ))}
                </svg>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt="Holy Life"
                  className="relative z-10 mt-3 size-[clamp(2.8rem,5.6vw,4.1rem)] object-contain"
                  src="/brand-mark.png"
                />
              </div>
              <div
                className="mt-1 rounded-md border px-4 py-1 text-[clamp(0.65rem,1.2vw,0.85rem)] font-bold shadow-sm"
                style={{
                  background: "linear-gradient(180deg, #f8e5a2 0%, #e8c059 100%)",
                  borderColor: "#b07a1e",
                  color: "#0f172a",
                }}
              >
                Batch {batchYear}
              </div>
            </div>
          </div>

          {/* Middle Recipient & Statement */}
          <div className="max-w-[70%] space-y-2.5">
            <p className="text-[clamp(0.7rem,1.2vw,0.85rem)] font-bold text-slate-900">
              is awarded to
            </p>
            <p className="text-[clamp(1.4rem,3.3vw,2.2rem)] font-extrabold leading-tight tracking-tight text-slate-950">
              {certificate.studentName}
            </p>
            <p className="pt-1 text-[clamp(0.68rem,1.15vw,0.82rem)] leading-relaxed text-slate-700">
              for the successful completion of the{" "}
              <strong className="font-bold text-slate-950">{courseTitle}</strong> Course
            </p>
            <p className="text-[clamp(0.64rem,1.05vw,0.78rem)] leading-relaxed text-slate-600">
              {outcomes.length > 0
                ? `with dedicated practice covering ${outcomes.join(", ")}, completing ${summaryBits.join(", ") || "all course modules"}.`
                : `with consistent dedication across ${summaryBits.join(", ") || "all course modules"}, mastering the core concepts and practical exercises.`}{" "}
              We found the learner hardworking, disciplined, and committed to personal growth,
              completing all required assessments on time.
            </p>
            <p className="pt-1 text-[clamp(0.68rem,1.18vw,0.85rem)] font-bold text-slate-900">
              You did it, and we are proud of you!
            </p>
          </div>

          {/* Bottom Row: Brand + Code (left) | Calligraphic Signature (center) */}
          <div className="flex items-end justify-between gap-4 pr-[18%]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt="Holy Life"
                  className="size-[clamp(1.5rem,2.6vw,2.1rem)] object-contain"
                  src="/brand-mark.png"
                />
                <span className="text-[clamp(0.9rem,1.8vw,1.2rem)] font-extrabold text-slate-950">
                  Holy Life
                </span>
              </div>
              <p className="font-mono text-[clamp(0.54rem,0.9vw,0.68rem)] text-slate-500">
                ID: {certificate.code} &nbsp;|&nbsp; Issued {issuedLabel}
              </p>
            </div>

            <div className="flex flex-col items-center text-center">
              <svg
                aria-hidden="true"
                className="h-[clamp(1.6rem,3vw,2.3rem)] w-[clamp(6.5rem,12vw,9rem)]"
                viewBox="0 0 140 36"
              >
                <path
                  d="M12 25 C22 4 36 6 32 22 C29 33 42 16 50 18 C56 19 54 27 60 25 C66 23 70 10 75 11 C78 12 73 25 82 24 C88 23 92 16 97 21 C102 25 112 19 124 22"
                  fill="none"
                  stroke="#0f172a"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                />
                <path
                  d="M10 30 C52 24 88 27 128 29"
                  fill="none"
                  stroke="#0f172a"
                  strokeLinecap="round"
                  strokeWidth="1.2"
                />
              </svg>
              <div className="w-[clamp(7.5rem,14vw,11rem)] border-t border-slate-400 pt-1">
                <p className="text-[clamp(0.7rem,1.3vw,0.9rem)] font-bold text-slate-950">
                  {instructorName}
                </p>
                <p className="text-[clamp(0.54rem,0.9vw,0.68rem)] text-slate-500">
                  {instructorTitle}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CertificateVerifier({
  initialCode = "",
  initialResult = null,
  isBn = false,
}: {
  initialCode?: string;
  initialResult?: PublicCertificateVerificationResult | null;
  isBn?: boolean;
}) {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [result, setResult] = useState<PublicCertificateVerificationResult | null>(initialResult);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = codeInput.trim().toUpperCase();
    setCodeInput(trimmed);
    if (!trimmed) {
      setResult({
        state: "invalid",
        queriedCode: "",
        error: isBn
          ? "সঠিক সার্টিফিকেট আইডি লিখুন (যেমন: HLC-20261219-XXXXXXXX)।"
          : "Enter a valid certificate ID (e.g., HLC-20261219-XXXXXXXX).",
      });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(
        `/api/learning/certificates/verify?code=${encodeURIComponent(trimmed)}`,
        { cache: "no-store" },
      );
      const payload = await response.json();
      if (payload.state === "found" && payload.certificate) {
        setResult({ state: "found", certificate: payload.certificate });
      } else if (payload.state === "not_found") {
        setResult({
          state: "not_found",
          queriedCode: payload.code || trimmed,
          error: payload.error || "No certificate found for this ID.",
        });
      } else {
        setResult({
          state: "invalid",
          queriedCode: trimmed,
          error: payload.error || "Enter a valid certificate ID.",
        });
      }
      if (typeof window !== "undefined") {
        const nextUrl = `/verify-certificate?code=${encodeURIComponent(trimmed)}`;
        window.history.replaceState(null, "", nextUrl);
      }
    } catch {
      setResult({
        state: "invalid",
        queriedCode: trimmed,
        error: isBn
          ? "এই মুহূর্তে যাচাই করা যায়নি। আবার চেষ্টা করুন।"
          : "Verification service is temporarily unavailable. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = async (code: string) => {
    try {
      const shareUrl = `${window.location.origin}/verify-certificate/${encodeURIComponent(code)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const cert = result?.state === "found" ? result.certificate : null;

  return (
    <div className="space-y-8">
      {/* Input / Paste Verification Card */}
      <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-teal-600/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
            <ShieldCheck className="size-6" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {isBn ? "সার্টিফিকেট যাচাই করুন" : "Verify a Holy Life Certificate"}
          </h1>
          <p className="mt-2 max-w-lg text-sm font-normal text-muted-foreground">
            {isBn
              ? "যেকোনো সার্টিফিকেটের Issue Key / ID পেস্ট করুন বা লিখুন। তাৎক্ষণিকভাবে সত্যতা যাচাই করে মূল সার্টিফিকেট দেখুন।"
              : "Paste or enter the certificate issue key printed on any Holy Life certificate to confirm its authenticity and view the official credential."}
          </p>
        </div>

        <form
          action="/verify-certificate"
          className="mt-6 flex flex-col gap-3 sm:flex-row"
          method="get"
          onSubmit={handleSubmit}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              aria-label={isBn ? "সার্টিফিকেট আইডি" : "Certificate issue key"}
              autoComplete="off"
              className="h-12 w-full rounded-xl border border-border bg-background pr-4 pl-10 font-mono text-sm uppercase tracking-wider text-foreground placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              maxLength={40}
              name="code"
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="HLC-20261219-DFC7CBFF"
              required
              spellCheck={false}
              type="text"
              value={codeInput}
            />
          </div>
          <button
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border px-6 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60"
            disabled={loading}
            style={TEAL_BUTTON_STYLE}
            type="submit"
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ShieldCheck className="size-4" />
            )}
            <span>{isBn ? "যাচাই করুন" : "Verify certificate"}</span>
          </button>
        </form>

        <p className="mt-3 text-center text-xs text-muted-foreground">
          {isBn ? "উদাহরণ ফরম্যাট:" : "Expected format:"}{" "}
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground">
            HLC-YYYYMMDD-XXXXXXXX
          </code>
        </p>
      </div>

      {/* Verification Output States */}
      {result?.state === "found" && cert && cert.status === "ISSUED" ? (
        <div className="space-y-6">
          {/* Verified Status Banner & Actions */}
          <div className="mx-auto flex max-w-[920px] flex-col gap-3 rounded-2xl border border-emerald-300/80 bg-emerald-50/75 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-emerald-800 dark:bg-emerald-950/35">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                <CheckCircle2 className="size-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                  {isBn ? "সত্যায়িত ও বৈধ সার্টিফিকেট" : "Verified Authentic Certificate"}
                </p>
                <p className="text-xs text-emerald-900/80 dark:text-emerald-200/85">
                  {isBn
                    ? `হলি লাইফ একাডেমি কর্তৃক ইস্যুকৃত · ${cert.code}`
                    : `Officially issued by Holy Life Academy · ${cert.code}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                onClick={() => handleCopyLink(cert.code)}
                type="button"
              >
                {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                <span>{copied ? (isBn ? "কপি হয়েছে" : "Copied!") : isBn ? "লিংক কপি" : "Copy link"}</span>
              </button>
              <a
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-slate-900 hover:bg-slate-50"
                href={`/api/learning/certificates/verify/${encodeURIComponent(cert.code)}/pdf`}
                rel="noreferrer"
                target="_blank"
              >
                <ExternalLink className="size-3.5" />
                <span>{isBn ? "PDF দেখুন" : "View PDF"}</span>
              </a>
              <a
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold shadow-xs transition-opacity hover:opacity-95"
                href={`/api/learning/certificates/verify/${encodeURIComponent(cert.code)}/pdf?download=1`}
                style={TEAL_BUTTON_STYLE}
              >
                <Download className="size-3.5" />
                <span>{isBn ? "PDF ডাউনলোড" : "Download PDF"}</span>
              </a>
            </div>
          </div>

          {/* Authentic Visual Certificate Display */}
          <CertificateVisualPreview certificate={cert} isBn={isBn} />

          {/* Credential Metadata Summary Bar */}
          <div className="mx-auto grid max-w-[920px] grid-cols-1 gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isBn ? "সার্টিফিকেট আইডি" : "Certificate ID"}
              </span>
              <code className="mt-1 block font-mono text-sm font-semibold text-foreground">
                {cert.code}
              </code>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isBn ? "প্রাপকের নাম" : "Recipient"}
              </span>
              <strong className="mt-1 block text-sm font-semibold text-foreground">
                {cert.studentName}
              </strong>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isBn ? "কোর্স" : "Course"}
              </span>
              <Link
                className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
                href={`/courses/${cert.courseSlug}`}
              >
                <span>{isBn && cert.courseTitleBn ? cert.courseTitleBn : cert.courseTitle}</span>
                <ExternalLink className="size-3" />
              </Link>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isBn ? "প্রশিক্ষক" : "Instructor"}
              </span>
              <strong className="mt-1 block text-sm font-medium text-foreground">
                {isBn && cert.instructorNameBn ? cert.instructorNameBn : cert.instructorName}
              </strong>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isBn ? "ইস্যুর তারিখ" : "Issued date"}
              </span>
              <strong className="mt-1 block text-sm font-medium text-foreground">
                {formatIssuedDate(cert.issuedAt)}
              </strong>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isBn ? "অবস্থা" : "Status"}
              </span>
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-600/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="size-3" />
                <span>{isBn ? "সত্যায়িত" : "Verified"}</span>
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {result?.state === "found" && cert && cert.status === "REVOKED" ? (
        <div
          className="mx-auto flex max-w-2xl items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-5 text-rose-950 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-100"
          role="alert"
        >
          <Ban className="mt-0.5 size-6 shrink-0 text-rose-600" />
          <div className="space-y-1">
            <h2 className="text-base font-bold">
              {isBn ? "এই সার্টিফিকেটটি বাতিল করা হয়েছে" : "Certificate Revoked"}
            </h2>
            <p className="text-xs">
              {isBn
                ? `আইডি ${cert.code} পূর্বে ইস্যু করা হয়েছিল, কিন্তু বর্তমানে এটি বাতিল (REVOKED) অবস্থায় আছে।`
                : `Certificate ${cert.code} was previously issued but has been revoked by an administrator.`}
            </p>
            {cert.revokedAt ? (
              <p className="text-xs text-rose-800 dark:text-rose-300">
                Revoked on {formatIssuedDate(cert.revokedAt)}
                {cert.revokeReason ? ` · Reason: ${cert.revokeReason}` : ""}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {result && (result.state === "not_found" || result.state === "invalid") ? (
        <div
          className="mx-auto flex max-w-2xl items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950 dark:border-amber-900 dark:bg-amber-950/35 dark:text-amber-100"
          role="alert"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div className="space-y-1">
            <h2 className="text-sm font-bold">
              {result.state === "not_found"
                ? isBn
                  ? "কোনো সার্টিফিকেট পাওয়া যায়নি"
                  : "No matching certificate found"
                : isBn
                  ? "সঠিক সার্টিফিকেট আইডি দিন"
                  : "Invalid certificate ID"}
            </h2>
            <p className="text-xs">{result.error}</p>
            {result.queriedCode ? (
              <p className="text-xs font-mono text-amber-900/80 dark:text-amber-200/80">
                Checked: {result.queriedCode}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
