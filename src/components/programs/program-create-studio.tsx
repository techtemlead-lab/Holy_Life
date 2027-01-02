"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Gift,
  HeartHandshake,
  Plus,
  Radio,
  Sparkles,
  Users,
  Video,
  X,
} from "lucide-react";
import { ProgramCoverImagePicker } from "@/components/programs/program-cover-image-picker";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  OUTCOMES_PRESETS,
  WHO_BENEFITS_PRESETS,
} from "@/lib/programs/program-content";
import { toast } from "@/lib/ui/toast";
import { cn } from "@/lib/utils";

type CoachOption = {
  id: string;
  name: string;
  email: string | null;
};

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function defaultLiveDateTime(): string {
  const d = new Date(Date.now() + 24 * 60 * 60_000);
  d.setHours(20, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ProgramCreateStudio({
  coaches,
  defaultCoachId,
}: {
  coaches: CoachOption[];
  defaultCoachId: string;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  // Basics
  const [name, setName] = useState("");
  const [nameBn, setNameBn] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [summary, setSummary] = useState("");
  const [summaryBn, setSummaryBn] = useState("");
  const [description, setDescription] = useState("");
  const [coachUserId, setCoachUserId] = useState(defaultCoachId);
  const [language, setLanguage] = useState<"both" | "bn" | "en">("both");
  const [coverImageUrl, setCoverImageUrl] = useState("");

  // Purpose & Who Will Benefit
  const [whyJoin, setWhyJoin] = useState("");
  const [whoBenefits, setWhoBenefits] = useState<string[]>([
    "Weight Loss & Metabolism",
    "Diabetes / Blood Sugar Care",
  ]);
  const [customBenefit, setCustomBenefit] = useState("");
  const [outcomes, setOutcomes] = useState<string[]>([
    "Weekly live doctor group consultation",
    "Live Q&A & health suggestions from doctor",
    "Replay recordings for every live session",
  ]);
  const [customOutcome, setCustomOutcome] = useState("");

  // Pricing & Subscription
  const [pricingMode, setPricingMode] = useState<"FREE" | "PAID">("PAID");
  const [price, setPrice] = useState("1500");
  const [durationDays, setDurationDays] = useState("30");
  const [checkInCadenceDays, setCheckInCadenceDays] = useState("7");
  const [allowSelfEnrollment, setAllowSelfEnrollment] = useState(true);
  const [status, setStatus] = useState<"ACTIVE" | "DRAFT">("ACTIVE");

  // First live session
  const [scheduleFirstLive, setScheduleFirstLive] = useState(true);
  const [firstTitle, setFirstTitle] = useState("Welcome Orientation & Live Doctor Q&A");
  const [firstScheduledAt, setFirstScheduledAt] = useState(defaultLiveDateTime);
  const [firstDuration, setFirstDuration] = useState("60");
  const [firstMax, setFirstMax] = useState("50");
  const [firstProvider, setFirstProvider] = useState<"BUILTIN_GROUP" | "ZOOM" | "GOOGLE_MEET">("BUILTIN_GROUP");
  const [firstMeetingUrl, setFirstMeetingUrl] = useState("");

  const selectedCoach = useMemo(
    () => coaches.find((c) => c.id === coachUserId) ?? null,
    [coaches, coachUserId],
  );
  const effectiveSlug = slugTouched ? slug : slugify(name);
  const displayPrice = pricingMode === "FREE" ? "FREE" : `BDT ${Number(price || 0).toLocaleString()}`;

  function toggleTag(list: string[], value: string, setter: (next: string[]) => void) {
    const exists = list.includes(value);
    setter(exists ? list.filter((item) => item !== value) : [...list, value]);
  }

  function addCustomBenefit() {
    const val = customBenefit.trim();
    if (!val) return;
    if (!whoBenefits.some((item) => item.toLowerCase() === val.toLowerCase())) {
      setWhoBenefits((prev) => [...prev, val]);
    }
    setCustomBenefit("");
  }

  function addCustomOutcome() {
    const val = customOutcome.trim();
    if (!val) return;
    if (!outcomes.some((item) => item.toLowerCase() === val.toLowerCase())) {
      setOutcomes((prev) => [...prev, val]);
    }
    setCustomOutcome("");
  }

  async function handleSubmit(publishStatus: "ACTIVE" | "DRAFT") {
    if (name.trim().length < 3) {
      toast.error("Please enter a program title (at least 3 characters).");
      return;
    }
    if (pricingMode === "PAID" && (!Number.isFinite(Number(price)) || Number(price) <= 0)) {
      toast.error("Enter a valid subscription price greater than 0, or choose Free Program.");
      return;
    }
    if (scheduleFirstLive && firstTitle.trim().length < 3) {
      toast.error("Enter a title for the first live class.");
      return;
    }
    if (scheduleFirstLive && firstProvider !== "BUILTIN_GROUP" && !firstMeetingUrl.trim()) {
      toast.error("Paste your Zoom / Google Meet link, or choose Built-in Group Video Call.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/healthcare/programs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          name,
          nameBn,
          slug: effectiveSlug,
          summary,
          summaryBn,
          description,
          coachUserId,
          language,
          coverImageUrl,
          whyJoin,
          whoBenefits,
          outcomes,
          pricingMode,
          price: pricingMode === "FREE" ? 0 : Number(price),
          currency: "BDT",
          durationDays: Number.parseInt(durationDays, 10) || 30,
          checkInCadenceDays: Number.parseInt(checkInCadenceDays, 10) || 7,
          allowSelfEnrollment,
          status: publishStatus,
          firstSession: scheduleFirstLive
            ? {
                enabled: true,
                title: firstTitle,
                scheduledAt: new Date(firstScheduledAt).toISOString(),
                durationMinutes: Number.parseInt(firstDuration, 10) || 60,
                maxParticipants: Number.parseInt(firstMax, 10) || 50,
                provider: firstProvider,
                meetingUrl: firstProvider === "BUILTIN_GROUP" ? "" : firstMeetingUrl,
                isFreePreview: false,
              }
            : { enabled: false },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        programId?: string;
      };
      if (!res.ok || !data.ok || !data.programId) {
        toast.error(data.error || "Could not create program.");
        return;
      }
      toast.success(data.message || "Program created!");
      router.push(`/admin/healthcare/programs/${data.programId}`);
      router.refresh();
    } catch {
      toast.error("Network error while creating program.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Top Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <Link
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition hover:text-foreground"
            href="/admin/healthcare/programs"
          >
            <ArrowLeft className="size-3.5" />
            Back to Programs
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Create Live Health Program
          </h1>
          <p className="text-sm text-muted-foreground">
            Create a free or paid doctor-led program explaining why to join, who benefits most, and host live group video calls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            className="ui-button ui-button-secondary cursor-pointer"
            disabled={submitting}
            onClick={() => void handleSubmit("DRAFT")}
            type="button"
          >
            Save as Draft
          </button>
          <button
            className="ui-button ui-button-primary inline-flex cursor-pointer items-center gap-1.5"
            disabled={submitting}
            onClick={() => void handleSubmit("ACTIVE")}
            type="button"
          >
            <Check className="size-4" />
            {submitting ? "Publishing…" : "Publish Program"}
          </button>
        </div>
      </div>

      {/* Main 2-Column Studio Grid */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(340px,0.85fr)]">
        {/* Left Builder Column */}
        <div className="space-y-5">
          {/* 1. Program Basics */}
          <Card className="border-border/90 shadow-2xs">
            <CardHeader className="border-b border-border/70 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-700 text-xs font-bold text-white">
                  1
                </span>
                <div>
                  <CardTitle className="text-base font-bold">Program Details</CardTitle>
                  <CardDescription className="text-xs">
                    Basic title, short promise, and the lead doctor or coach.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs font-semibold text-foreground sm:col-span-2">
                  <span>Program Title (English) *</span>
                  <input
                    className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm font-normal focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. 30-Day Diabetes & Weight Control Live Program"
                    value={name}
                  />
                </label>

                <label className="space-y-1.5 text-xs font-semibold text-foreground">
                  <span>Title in Bangla (optional)</span>
                  <input
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                    onChange={(e) => setNameBn(e.target.value)}
                    placeholder="যেমন: ৩০ দিনের ডায়াবেটিস ও ওজন নিয়ন্ত্রণ লাইভ প্রোগ্রাম"
                    value={nameBn}
                  />
                </label>

                <label className="space-y-1.5 text-xs font-semibold text-foreground">
                  <span>URL Slug</span>
                  <input
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 font-mono text-xs font-normal"
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(slugify(e.target.value));
                    }}
                    placeholder="auto-generated-from-title"
                    value={effectiveSlug}
                  />
                </label>

                <label className="space-y-1.5 text-xs font-semibold text-foreground sm:col-span-2">
                  <span>Short Summary (shown on program cards)</span>
                  <input
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Weekly live doctor group calls, diet guidance & practical daily health tips."
                    value={summary}
                  />
                </label>

                <label className="space-y-1.5 text-xs font-semibold text-foreground sm:col-span-2">
                  <span>Summary in Bangla (optional)</span>
                  <input
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                    onChange={(e) => setSummaryBn(e.target.value)}
                    placeholder="প্রতি সপ্তাহে ডাক্তারের সাথে লাইভ গ্রুপ কল, ডায়েট গাইডলাইন ও বাস্তবসম্মত স্বাস্থ্য পরামর্শ।"
                    value={summaryBn}
                  />
                </label>

                <label className="space-y-1.5 text-xs font-semibold text-foreground">
                  <span>Lead Doctor / Coach</span>
                  <select
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                    onChange={(e) => setCoachUserId(e.target.value)}
                    value={coachUserId}
                  >
                    <option value="">Holy Life Team</option>
                    {coaches.map((coach) => (
                      <option key={coach.id} value={coach.id}>
                        {coach.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5 text-xs font-semibold text-foreground">
                  <span>Session Language</span>
                  <select
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                    onChange={(e) => setLanguage(e.target.value as "both" | "bn" | "en")}
                    value={language}
                  >
                    <option value="both">Bangla &amp; English</option>
                    <option value="bn">Bangla (বাংলা)</option>
                    <option value="en">English</option>
                  </select>
                </label>

                <label className="space-y-1.5 text-xs font-semibold text-foreground sm:col-span-2">
                  <span>Full Description</span>
                  <textarea
                    className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm font-normal leading-relaxed"
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Explain how the live sessions work, what topics the doctor covers, and how patients benefit week by week."
                    rows={3}
                    value={description}
                  />
                </label>

                <div className="sm:col-span-2 border-t border-border/70 pt-4">
                  <ProgramCoverImagePicker
                    onChange={setCoverImageUrl}
                    value={coverImageUrl}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2. Why Join & Who Will Benefit */}
          <Card className="border-border/90 shadow-2xs">
            <CardHeader className="border-b border-border/70 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-700 text-xs font-bold text-white">
                  2
                </span>
                <div>
                  <CardTitle className="flex items-center gap-2 text-base font-bold">
                    <HeartHandshake className="size-4 text-emerald-700" />
                    Why This Program &amp; Who Will Benefit
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Help patients quickly understand why the program exists and whether it is right for them.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5 p-5">
              <label className="block space-y-1.5 text-xs font-semibold text-foreground">
                <span>Why should someone join this program? (Purpose)</span>
                <textarea
                  className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm font-normal leading-relaxed"
                  onChange={(e) => setWhyJoin(e.target.value)}
                  placeholder="e.g. Many patients struggle to apply medical advice in daily life. Inside our live group calls, the doctor answers real questions and shares simple weekly habits you can follow right away."
                  rows={3}
                  value={whyJoin}
                />
              </label>

              {/* Who benefits chips */}
              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-foreground">
                  Who will benefit most? (Click to select or add custom)
                </span>
                <div className="flex flex-wrap gap-2">
                  {WHO_BENEFITS_PRESETS.map((preset) => {
                    const active = whoBenefits.includes(preset);
                    return (
                      <button
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition",
                          active
                            ? "border-emerald-700 bg-emerald-700 text-white shadow-2xs"
                            : "border-border bg-background text-foreground hover:border-emerald-400 hover:bg-emerald-50/50",
                        )}
                        key={preset}
                        onClick={() => toggleTag(whoBenefits, preset, setWhoBenefits)}
                        type="button"
                      >
                        {active ? <Check className="size-3" /> : <Plus className="size-3 opacity-60" />}
                        {preset}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    className="h-9 flex-1 rounded-lg border border-input bg-background px-3 text-xs"
                    onChange={(e) => setCustomBenefit(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomBenefit();
                      }
                    }}
                    placeholder="Add custom audience (e.g. Newly diagnosed diabetic patients)…"
                    value={customBenefit}
                  />
                  <button
                    className="ui-button ui-button-secondary h-9 cursor-pointer px-3 text-xs"
                    onClick={addCustomBenefit}
                    type="button"
                  >
                    Add
                  </button>
                </div>
                {whoBenefits.some((item) => !(WHO_BENEFITS_PRESETS as readonly string[]).includes(item)) ? (
                  <div className="flex flex-wrap gap-1.5">
                    {whoBenefits
                      .filter((item) => !(WHO_BENEFITS_PRESETS as readonly string[]).includes(item))
                      .map((item) => (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900"
                          key={item}
                        >
                          {item}
                          <button
                            className="cursor-pointer rounded-full p-0.5 hover:bg-emerald-200/70"
                            onClick={() => setWhoBenefits((prev) => prev.filter((x) => x !== item))}
                            type="button"
                          >
                            <X className="size-3" />
                          </button>
                        </span>
                      ))}
                  </div>
                ) : null}
              </div>

              {/* Patient Outcomes */}
              <div className="space-y-2.5 border-t border-border/70 pt-4">
                <span className="block text-xs font-semibold text-foreground">
                  What patients get in every live session (Benefits)
                </span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {OUTCOMES_PRESETS.map((preset) => {
                    const active = outcomes.includes(preset);
                    return (
                      <button
                        className={cn(
                          "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition",
                          active
                            ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
                            : "border-border bg-background text-muted-foreground hover:bg-muted/40",
                        )}
                        key={preset}
                        onClick={() => toggleTag(outcomes, preset, setOutcomes)}
                        type="button"
                      >
                        <CheckCircle2
                          className={cn(
                            "size-4 shrink-0",
                            active ? "text-emerald-600" : "text-muted-foreground/40",
                          )}
                        />
                        <span>{preset}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    className="h-9 flex-1 rounded-lg border border-input bg-background px-3 text-xs"
                    onChange={(e) => setCustomOutcome(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomOutcome();
                      }
                    }}
                    placeholder="Add another benefit (e.g. Printable PDF meal chart)…"
                    value={customOutcome}
                  />
                  <button
                    className="ui-button ui-button-secondary h-9 cursor-pointer px-3 text-xs"
                    onClick={addCustomOutcome}
                    type="button"
                  >
                    Add
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 3. Free / Paid Subscription */}
          <Card className="border-border/90 shadow-2xs">
            <CardHeader className="border-b border-border/70 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-700 text-xs font-bold text-white">
                  3
                </span>
                <div>
                  <CardTitle className="text-base font-bold">Subscription &amp; Pricing</CardTitle>
                  <CardDescription className="text-xs">
                    Make it completely free or charge a subscription fee via bKash, Nagad, Rocket &amp; SSLCommerz.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition",
                    pricingMode === "FREE"
                      ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/20 dark:bg-emerald-950/35"
                      : "border-border bg-card hover:bg-muted/30",
                  )}
                  onClick={() => setPricingMode("FREE")}
                  type="button"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                    <Gift className="size-5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-foreground">Free Program</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Anyone can subscribe instantly and join live group calls for free.
                    </p>
                  </div>
                </button>

                <button
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition",
                    pricingMode === "PAID"
                      ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/20 dark:bg-emerald-950/35"
                      : "border-border bg-card hover:bg-muted/30",
                  )}
                  onClick={() => setPricingMode("PAID")}
                  type="button"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300">
                    <CreditCard className="size-5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-foreground">Paid Subscription</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Members pay before joining live group calls &amp; accessing replays.
                    </p>
                  </div>
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                {pricingMode === "PAID" ? (
                  <label className="space-y-1.5 text-xs font-semibold text-foreground">
                    <span>Subscription Fee (BDT) *</span>
                    <input
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-semibold tabular-nums"
                      min={1}
                      onChange={(e) => setPrice(e.target.value)}
                      type="number"
                      value={price}
                    />
                  </label>
                ) : null}
                <label className="space-y-1.5 text-xs font-semibold text-foreground">
                  <span>Duration (days)</span>
                  <input
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm tabular-nums"
                    max={3650}
                    min={1}
                    onChange={(e) => setDurationDays(e.target.value)}
                    type="number"
                    value={durationDays}
                  />
                </label>
                <label className="space-y-1.5 text-xs font-semibold text-foreground">
                  <span>Check-in every (days)</span>
                  <input
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm tabular-nums"
                    max={365}
                    min={1}
                    onChange={(e) => setCheckInCadenceDays(e.target.value)}
                    type="number"
                    value={checkInCadenceDays}
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                  <input
                    checked={allowSelfEnrollment}
                    onChange={(e) => setAllowSelfEnrollment(e.target.checked)}
                    type="checkbox"
                  />
                  <span>Allow public users to subscribe online</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                  <input
                    checked={status === "ACTIVE"}
                    onChange={(e) => setStatus(e.target.checked ? "ACTIVE" : "DRAFT")}
                    type="checkbox"
                  />
                  <span>Publish live immediately</span>
                </label>
              </div>
            </CardContent>
          </Card>

          {/* 4. First Live Group Call */}
          <Card className="border-border/90 shadow-2xs">
            <CardHeader className="border-b border-border/70 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-700 text-xs font-bold text-white">
                    4
                  </span>
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base font-bold">
                      <Video className="size-4 text-emerald-700" />
                      First Live Group Class (Optional)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Schedule your kickoff group call so subscribers see an upcoming session immediately.
                    </CardDescription>
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                  <input
                    checked={scheduleFirstLive}
                    onChange={(e) => setScheduleFirstLive(e.target.checked)}
                    type="checkbox"
                  />
                  <span>Include</span>
                </label>
              </div>
            </CardHeader>
            {scheduleFirstLive ? (
              <CardContent className="space-y-4 p-5">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="space-y-1.5 text-xs font-semibold text-foreground sm:col-span-2">
                    <span>Session Title *</span>
                    <input
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                      onChange={(e) => setFirstTitle(e.target.value)}
                      value={firstTitle}
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-foreground">
                    <span>Group Call Media</span>
                    <select
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                      onChange={(e) =>
                        setFirstProvider(e.target.value as "BUILTIN_GROUP" | "ZOOM" | "GOOGLE_MEET")
                      }
                      value={firstProvider}
                    >
                      <option value="BUILTIN_GROUP">Built-in Group Call (up to 50)</option>
                      <option value="ZOOM">Zoom Link</option>
                      <option value="GOOGLE_MEET">Google Meet Link</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-foreground">
                    <span>Date &amp; Time</span>
                    <input
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                      onChange={(e) => setFirstScheduledAt(e.target.value)}
                      type="datetime-local"
                      value={firstScheduledAt}
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-foreground">
                    <span>Duration (min)</span>
                    <input
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                      max={360}
                      min={15}
                      onChange={(e) => setFirstDuration(e.target.value)}
                      type="number"
                      value={firstDuration}
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-foreground">
                    <span>Max Participants</span>
                    <input
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                      max={50}
                      min={2}
                      onChange={(e) => setFirstMax(e.target.value)}
                      type="number"
                      value={firstMax}
                    />
                  </label>
                  {firstProvider !== "BUILTIN_GROUP" ? (
                    <label className="space-y-1.5 text-xs font-semibold text-foreground sm:col-span-2 lg:col-span-3">
                      <span>Meeting Link *</span>
                      <input
                        className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal"
                        onChange={(e) => setFirstMeetingUrl(e.target.value)}
                        placeholder="https://meet.google.com/... or https://zoom.us/j/..."
                        type="url"
                        value={firstMeetingUrl}
                      />
                    </label>
                  ) : null}
                </div>
              </CardContent>
            ) : null}
          </Card>
        </div>

        {/* Right Sticky Live Preview */}
        <aside className="space-y-4 xl:sticky xl:top-20">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="size-3.5 text-emerald-600" />
            Live Public Card Preview
          </div>

          <Card className="overflow-hidden border-emerald-200/80 shadow-md dark:border-emerald-900">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#0C2E28] via-emerald-900 to-teal-800">
              {coverImageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  alt={name.trim() || "Program cover"}
                  className="h-full w-full object-cover"
                  src={coverImageUrl}
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-5 text-center text-white/90">
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
                    <Radio className="size-5" />
                  </span>
                  <span className="text-xs font-medium text-emerald-100/85">Cover image preview (16:9)</span>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                <Badge className="border-0 bg-emerald-950/85 text-white shadow-sm backdrop-blur-sm">
                  <Radio className="mr-1 size-3" />
                  Live Group Program
                </Badge>
                <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-bold text-emerald-950 shadow-sm backdrop-blur-sm">
                  {displayPrice}
                </span>
              </div>
            </div>

            <CardContent className="space-y-4 p-5">
              <div className="space-y-1">
                <h3 className="text-lg font-bold leading-snug text-foreground">
                  {name.trim() || "Your Live Program Title"}
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {summary.trim() ||
                    "Explain how your live doctor group classes help patients build healthier daily habits."}
                </p>
              </div>
              {whyJoin.trim() ? (
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    Why Join
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-foreground">{whyJoin}</p>
                </div>
              ) : null}

              {whoBenefits.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    Who Will Benefit
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {whoBenefits.slice(0, 5).map((item) => (
                      <Badge key={item} variant="secondary">
                        {item}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}

              {outcomes.length > 0 ? (
                <ul className="space-y-1.5 border-t border-border/70 pt-3">
                  {outcomes.slice(0, 4).map((item) => (
                    <li className="flex items-start gap-2 text-xs text-foreground" key={item}>
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                  <Users className="size-3.5 text-emerald-700" />
                  {selectedCoach?.name ?? "Holy Life Team"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5" />
                  {durationDays || 30} days
                </span>
                {scheduleFirstLive ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                    <Calendar className="size-3.5" />
                    Live Call Ready
                  </span>
                ) : null}
              </div>

              <div className="rounded-xl bg-[#0C2E28] py-2.5 text-center text-xs font-bold text-white">
                {pricingMode === "FREE" ? "Join Free & Access Live Classes" : `Subscribe · ${displayPrice}`}
              </div>
            </CardContent>
          </Card>

          <button
            className="ui-button ui-button-primary inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 font-bold"
            disabled={submitting}
            onClick={() => void handleSubmit(status)}
            type="button"
          >
            <Check className="size-4" />
            {submitting
              ? "Saving Program…"
              : status === "ACTIVE"
                ? "Publish Program Now"
                : "Save Draft Program"}
          </button>
        </aside>
      </div>
    </div>
  );
}
