import Link from "next/link";
import {
  CalendarClock,
  ClipboardCheck,
  Droplets,
  FileDown,
  HeartPulse,
  Scale,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { MemberStatStrip } from "@/components/dashboard/member-ui";
import {
  HealthTrendChart,
  ProgressHistoryFilter,
  VitalsFormEnhancer,
  type VitalTrendPoint,
} from "@/components/healthcare/health-records-interactive";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ButtonLink,
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionCard,
  StatusBadge,
} from "@/components/ui/panel-ui";
import { writeAuditLog } from "@/lib/auth/audit";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { formatDisplayDate } from "@/lib/appointments/time";
import { classifyBloodPressure } from "@/lib/clinical/vitals-classification";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SearchQuery = { error?: string; success?: string };
type NumericValue = { toString(): string } | number | null | undefined;

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

function display(value: string | null | undefined): string {
  return value?.trim() || "Not recorded";
}

function numeric(value: NumericValue, digits = 0): string {
  if (value === null || value === undefined) return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return digits > 0 ? number.toFixed(digits) : String(number);
}

function latestValue<T>(items: T[], getter: (item: T) => unknown): T | null {
  return (
    items.find((item) => {
      const value = getter(item);
      return value !== null && value !== undefined && value !== "";
    }) ?? null
  );
}

function dayStartUtc(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

function humanizeConditionStatus(value: string | null | undefined): {
  label: string;
  variant: "secondary" | "success" | "warning" | "info";
} {
  switch (value) {
    case "NO":
      return { label: "No", variant: "success" };
    case "YES":
      return { label: "Yes", variant: "warning" };
    case "YES_CONTROLLED":
      return { label: "Controlled", variant: "info" };
    default:
      return { label: "Not assessed", variant: "secondary" };
  }
}

function bmiHelper(bmi: number | null): string {
  if (bmi === null || !Number.isFinite(bmi)) return "Auto-calculated from height + weight";
  if (bmi < 18.5) return "Underweight range (<18.5)";
  if (bmi < 25) return "Healthy range (18.5–24.9)";
  if (bmi < 30) return "Overweight range (25–29.9)";
  return "Obese range (30+)";
}

function bpHelper(systolic: number | null, diastolic: number | null): string {
  return classifyBloodPressure(systolic, diastolic).label;
}

function glucoseHelper(glucose: number | null): string {
  if (glucose === null || !Number.isFinite(glucose)) return "Fasting normal: 70–99 mg/dL";
  if (glucose < 70) return "Low (<70 mg/dL)";
  if (glucose <= 99) return "Fasting normal (70–99 mg/dL)";
  if (glucose < 140) return "Normal post-meal (<140 mg/dL)";
  return "Elevated — check with doctor";
}

export default async function DashboardHealthRecordsPage({
  searchParams,
}: {
  searchParams: Promise<SearchQuery>;
}) {
  const [session, query] = await Promise.all([
    requireAuthenticatedSession("/dashboard/healthcare/records"),
    searchParams,
  ]);

  const patient = await db.patientProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      clinicalProfile: true,
      vitals: { orderBy: { recordedAt: "desc" }, take: 120 },
      appointments: {
        where: { clinicalEncounter: { isNot: null } },
        include: {
          doctor: true,
          clinicalEncounter: true,
          prescriptions: {
            where: { status: "SIGNED" },
            orderBy: { version: "desc" },
            take: 1,
            select: { id: true, code: true, followUpDate: true },
          },
        },
        orderBy: [{ appointmentDate: "desc" }, { startTime: "desc" }],
        take: 80,
      },
    },
  });

  const wellnessPlans = await db.wellnessEnrollment.findMany({
    where: { userId: session.user.id, status: { not: "CANCELLED" } },
    include: {
      program: { include: { coach: { select: { name: true } } } },
      currentMilestone: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 20,
  });

  if (!patient) {
    return (
      <div className="dashboard-page member-page-stack space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Healthcare", href: "/dashboard/healthcare/appointments" },
            { label: "Health tracking" },
          ]}
          description="Keep your weight, BMI, blood pressure, blood sugar, and doctor consultation history together in one private place."
          eyebrow="Health tracking"
          title="My health tracking"
          actions={
            <Link
              className={cn(buttonVariants({ size: "sm" }), "h-9 rounded-lg border px-4 text-xs font-semibold")}
              href="/dashboard/profile"
              style={TEAL_BUTTON_STYLE}
            >
              Complete health profile
            </Link>
          }
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            {
              step: "1",
              title: "Complete your profile",
              body: "Add basic details like date of birth, blood group, and allergies to create your patient chart.",
            },
            {
              step: "2",
              title: "Log home measurements",
              body: "Track weight, height (auto BMI), blood pressure, and blood sugar whenever you check them.",
            },
            {
              step: "3",
              title: "Bring history to visits",
              body: "View trends, follow-up dates, and download CSV reports to share with your doctor.",
            },
          ].map((item) => (
            <Card className="flex items-start gap-3 border-border bg-card p-4" key={item.step}>
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-900 dark:bg-teal-900/60 dark:text-teal-200">
                {item.step}
              </span>
              <div className="space-y-0.5">
                <strong className="block text-sm font-semibold text-foreground">{item.title}</strong>
                <p className="text-xs leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            </Card>
          ))}
        </div>

        <SectionCard title="Clinical record">
          <EmptyState
            icon="activity"
            title="No linked patient record yet"
            description="Complete your health profile first. Your patient record and self-tracking history will then appear here automatically."
          />
        </SectionCard>
      </div>
    );
  }

  await writeAuditLog({
    actorId: session.user.id,
    action: "VIEW_SENSITIVE_DATA",
    department: "HEALTHCARE",
    targetType: "OwnClinicalRecord",
    targetId: patient.id,
  });

  const latestHeightRow = latestValue(patient.vitals, (item) => item.heightCm);
  const latestWeightRow = latestValue(patient.vitals, (item) => item.weightKg);
  const latestBmiRow = latestValue(patient.vitals, (item) => item.bmi);
  const latestBpRow =
    patient.vitals.find((item) => item.systolicMmHg !== null && item.diastolicMmHg !== null) ?? null;
  const latestGlucoseRow = latestValue(patient.vitals, (item) => item.bloodGlucoseMgDl);

  const latestHeightCm = latestHeightRow?.heightCm ? Number(latestHeightRow.heightCm) : null;
  const latestBmiNum = latestBmiRow?.bmi ? Number(latestBmiRow.bmi) : null;
  const latestGlucoseNum = latestGlucoseRow?.bloodGlucoseMgDl
    ? Number(latestGlucoseRow.bloodGlucoseMgDl)
    : null;

  const trendPoints: VitalTrendPoint[] = [...patient.vitals]
    .reverse()
    .map((vital) => ({
      id: vital.id,
      dateLabel: vital.recordedAt.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Dhaka",
      }),
      shortDate: vital.recordedAt.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Dhaka",
      }),
      source: vital.source === "MEMBER_SELF" ? "MEMBER_SELF" : "CLINICAL",
      weightKg: vital.weightKg !== null ? Number(vital.weightKg) : null,
      bmi: vital.bmi !== null ? Number(vital.bmi) : null,
      systolic: vital.systolicMmHg ?? null,
      diastolic: vital.diastolicMmHg ?? null,
      glucose: vital.bloodGlucoseMgDl !== null ? Number(vital.bloodGlucoseMgDl) : null,
    }));

  const followUps = patient.appointments
    .map((appointment) => {
      const prescription = appointment.prescriptions[0];
      const followUpDate =
        prescription?.followUpDate ?? appointment.clinicalEncounter?.followUpDate ?? null;
      return followUpDate
        ? {
            appointmentId: appointment.id,
            appointmentCode: appointment.code,
            doctorName: appointment.doctor.name,
            followUpDate,
            prescriptionId: prescription?.id ?? null,
            prescriptionCode: prescription?.code ?? null,
          }
        : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.followUpDate.getTime() - b.followUpDate.getTime());

  const today = dayStartUtc(new Date());
  const visibleFollowUps = followUps
    .filter((item) => item.followUpDate.getTime() >= today.getTime() - 30 * 86_400_000)
    .slice(0, 10);

  const historyItems = patient.vitals.slice(0, 50).map((vital) => {
    const formattedDate = vital.recordedAt.toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Dhaka",
    });
    const isSelf = vital.source === "MEMBER_SELF";
    const bpValid = vital.systolicMmHg !== null && vital.diastolicMmHg !== null;
    const bpValue = bpValid ? `${vital.systolicMmHg}/${vital.diastolicMmHg} mmHg` : "—";

    return {
      id: vital.id,
      source: (isSelf ? "MEMBER_SELF" : "CLINICAL") as "MEMBER_SELF" | "CLINICAL",
      desktopRow: (
        <tr className="transition-colors hover:bg-secondary/25" key={vital.id}>
          <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-foreground">
            {formattedDate}
          </td>
          <td className="px-4 py-3">
            <StatusBadge tone={isSelf ? "info" : "neutral"}>
              {isSelf ? "Self reported" : "Clinical team"}
            </StatusBadge>
          </td>
          <td className="px-4 py-3">
            <div className="text-xs font-semibold tabular-nums text-foreground">
              {vital.weightKg ? `${numeric(vital.weightKg, 1)} kg` : "—"}
            </div>
            {vital.bmi ? (
              <div className="text-[11px] text-muted-foreground">BMI {numeric(vital.bmi, 2)}</div>
            ) : null}
          </td>
          <td className="px-4 py-3 text-xs tabular-nums text-foreground">{bpValue}</td>
          <td className="px-4 py-3 text-xs tabular-nums text-foreground">
            {vital.bloodGlucoseMgDl ? `${numeric(vital.bloodGlucoseMgDl, 1)} mg/dL` : "—"}
          </td>
          <td className="max-w-[200px] truncate px-4 py-3 text-xs text-muted-foreground">
            {vital.notes?.trim() || "—"}
          </td>
        </tr>
      ),
      mobileCard: (
        <Card className="space-y-2.5 border-border bg-card p-3.5" key={`m-${vital.id}`}>
          <div className="flex items-center justify-between gap-2">
            <strong className="text-xs font-semibold text-foreground">{formattedDate}</strong>
            <StatusBadge tone={isSelf ? "info" : "neutral"}>
              {isSelf ? "Self reported" : "Clinical team"}
            </StatusBadge>
          </div>
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-border/70 bg-secondary/30 p-2.5 text-xs">
            <div>
              <span className="block text-[10px] text-muted-foreground">Weight / BMI</span>
              <strong className="font-semibold tabular-nums text-foreground">
                {vital.weightKg ? `${numeric(vital.weightKg, 1)} kg` : "—"}
              </strong>
              {vital.bmi ? (
                <span className="block text-[10px] text-muted-foreground">
                  BMI {numeric(vital.bmi, 2)}
                </span>
              ) : null}
            </div>
            <div>
              <span className="block text-[10px] text-muted-foreground">BP</span>
              <strong className="font-semibold tabular-nums text-foreground">
                {bpValid ? `${vital.systolicMmHg}/${vital.diastolicMmHg}` : "—"}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] text-muted-foreground">Glucose</span>
              <strong className="font-semibold tabular-nums text-foreground">
                {vital.bloodGlucoseMgDl ? `${numeric(vital.bloodGlucoseMgDl, 1)}` : "—"}
              </strong>
            </div>
          </div>
          {vital.notes?.trim() ? (
            <p className="text-xs text-muted-foreground">{vital.notes.trim()}</p>
          ) : null}
        </Card>
      ),
    };
  });

  const diabetesBadge = humanizeConditionStatus(patient.clinicalProfile?.diabetesStatus);
  const hypertensionBadge = humanizeConditionStatus(patient.clinicalProfile?.hypertensionStatus);

  return (
    <div className="dashboard-page member-page-stack space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Healthcare", href: "/dashboard/healthcare/appointments" },
          { label: "Health tracking" },
        ]}
        description="Log your home readings, spot trends over time, track doctor follow-ups, and share your history safely during consultations."
        eyebrow="Health records"
        title="Health records"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/dashboard/healthcare/prescriptions" icon="clipboard" variant="quiet">
              My prescriptions
            </ButtonLink>
            <ButtonLink href="/api/dashboard/healthcare/records/history.csv" icon="file" variant="secondary">
              Download history
            </ButtonLink>
          </div>
        }
      />

      {query.error ? (
        <Alert variant="destructive">
          <AlertDescription>{query.error}</AlertDescription>
        </Alert>
      ) : null}
      {query.success ? (
        <Alert variant="success">
          <AlertDescription>{query.success}</AlertDescription>
        </Alert>
      ) : null}

      {/* Simple 3-step orientation strip (shown only before first reading) */}
      {patient.vitals.length === 0 ? (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {[
          {
            step: "1",
            icon: Scale,
            title: "Log any reading",
            body: "Weight, height, BP, or blood sugar — enter even a single measurement anytime.",
          },
          {
            step: "2",
            icon: Sparkles,
            title: "Instant range feedback",
            body: "BMI and healthy range indicators update live as you type your numbers.",
          },
          {
            step: "3",
            icon: FileDown,
            title: "Ready for your doctor",
            body: "Self-reported readings stay separate from clinical entries and export as CSV.",
          },
        ].map((item) => {
          const StepIcon = item.icon;
          return (
            <div
              className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3.5 shadow-2xs"
              key={item.step}
            >
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                <StepIcon className="size-4" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                    Step {item.step}
                  </span>
                  <strong className="truncate text-xs font-semibold text-foreground">
                    {item.title}
                  </strong>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            </div>
          );
        })}
      </div>
      ) : null}

      {/* Latest health snapshot */}
      <MemberStatStrip
        ariaLabel="Latest health vitals"
        items={[
          {
            label: "Latest weight",
            value: latestWeightRow?.weightKg ? `${numeric(latestWeightRow.weightKg, 1)} kg` : "—",
            helper: latestHeightCm ? `Saved height: ${latestHeightCm} cm` : "Add height to compute BMI",
            icon: "activity",
            tone: "health",
          },
          {
            label: "Latest BMI",
            value: latestBmiRow?.bmi ? numeric(latestBmiRow.bmi, 2) : "—",
            helper: bmiHelper(latestBmiNum),
            icon: "heart",
            tone: latestBmiNum !== null && latestBmiNum >= 18.5 && latestBmiNum < 25 ? "success" : "health",
          },
          {
            label: "Latest blood pressure",
            value: latestBpRow ? `${latestBpRow.systolicMmHg}/${latestBpRow.diastolicMmHg}` : "—",
            helper: bpHelper(latestBpRow?.systolicMmHg ?? null, latestBpRow?.diastolicMmHg ?? null),
            icon: "activity",
            tone: (() => {
              const bp = classifyBloodPressure(
                latestBpRow?.systolicMmHg ?? null,
                latestBpRow?.diastolicMmHg ?? null,
              );
              if (bp.tone === "health") return "success";
              if (bp.tone === "warning" || bp.tone === "danger") return "warning";
              return "neutral";
            })(),
          },
          {
            label: "Latest blood glucose",
            value: latestGlucoseRow?.bloodGlucoseMgDl
              ? `${numeric(latestGlucoseRow.bloodGlucoseMgDl, 1)} mg/dL`
              : "—",
            helper: glucoseHelper(latestGlucoseNum),
            icon: "activity",
            tone:
              latestGlucoseNum !== null && latestGlucoseNum >= 70 && latestGlucoseNum <= 99
                ? "success"
                : "health",
          },
        ]}
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* Main Column */}
        <div className="space-y-6 xl:col-span-8">
          <details
            className="group rounded-2xl border border-border bg-card shadow-2xs"
            open={patient.vitals.length === 0}
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  + Log new health reading
                </h2>
                <p className="text-xs text-muted-foreground">
                  Record weight, blood pressure, or blood sugar tagged as Self reported.
                </p>
              </div>
              <span className="inline-flex h-8 shrink-0 items-center rounded-lg border border-teal-200 bg-teal-50 px-3 text-xs font-semibold text-teal-800 group-open:hidden dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200">
                Add reading
              </span>
              <span className="hidden h-8 shrink-0 items-center rounded-lg border border-border bg-secondary px-3 text-xs font-semibold text-foreground group-open:inline-flex">
                Hide form
              </span>
            </summary>
            <div className="border-t border-border/70 px-5 pb-5 pt-4">
            <VitalsFormEnhancer latestHeightCm={latestHeightCm}>
              <form
                action="/api/dashboard/healthcare/records/vitals"
                className="space-y-4"
                method="post"
              >
                {/* Body Measurements */}
                <div
                  className="rounded-xl border border-border bg-secondary/25 p-4"
                  data-vital-group="body"
                >
                  <div className="mb-3 flex items-center gap-2">
                    <span className="inline-flex size-7 items-center justify-center rounded-lg bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200">
                      <Scale className="size-3.5" />
                    </span>
                    <div>
                      <strong className="block text-xs font-semibold text-foreground">
                        Body measurements (Weight &amp; BMI)
                      </strong>
                      <span className="text-[11px] text-muted-foreground">
                        {latestHeightCm
                          ? `Height is optional — your saved height (${latestHeightCm} cm) will be reused for BMI.`
                          : "Enter height once so BMI calculates automatically every time you log weight."}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <label className="form-field">
                      <span>Height (cm)</span>
                      <input
                        inputMode="decimal"
                        max="300"
                        min="20"
                        name="heightCm"
                        placeholder={latestHeightCm ? `Saved: ${latestHeightCm}` : "e.g. 170"}
                        step="0.1"
                        type="number"
                      />
                    </label>
                    <label className="form-field">
                      <span>Weight (kg)</span>
                      <input
                        inputMode="decimal"
                        max="500"
                        min="0.5"
                        name="weightKg"
                        placeholder="e.g. 72.5"
                        step="0.1"
                        type="number"
                      />
                    </label>
                  </div>
                </div>

                {/* Blood Pressure */}
                <div
                  className="rounded-xl border border-border bg-secondary/25 p-4"
                  data-vital-group="bp"
                >
                  <div className="mb-3 flex items-center gap-2">
                    <span className="inline-flex size-7 items-center justify-center rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                      <HeartPulse className="size-3.5" />
                    </span>
                    <div>
                      <strong className="block text-xs font-semibold text-foreground">
                        Blood pressure (mmHg)
                      </strong>
                      <span className="text-[11px] text-muted-foreground">
                        Enter both numbers together. Normal adult target is below 120 / 80 mmHg.
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <label className="form-field">
                      <span>Systolic BP (top number)</span>
                      <input
                        inputMode="numeric"
                        max="300"
                        min="40"
                        name="systolicMmHg"
                        placeholder="e.g. 120"
                        step="1"
                        type="number"
                      />
                    </label>
                    <label className="form-field">
                      <span>Diastolic BP (bottom number)</span>
                      <input
                        inputMode="numeric"
                        max="250"
                        min="20"
                        name="diastolicMmHg"
                        placeholder="e.g. 80"
                        step="1"
                        type="number"
                      />
                    </label>
                  </div>
                </div>

                {/* Blood Glucose */}
                <div
                  className="rounded-xl border border-border bg-secondary/25 p-4"
                  data-vital-group="glucose"
                >
                  <div className="mb-3 flex items-center gap-2">
                    <span className="inline-flex size-7 items-center justify-center rounded-lg bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-200">
                      <Droplets className="size-3.5" />
                    </span>
                    <div>
                      <strong className="block text-xs font-semibold text-foreground">
                        Blood glucose (sugar)
                      </strong>
                      <span className="text-[11px] text-muted-foreground">
                        Note below whether this reading was taken fasting or 2 hours after a meal.
                      </span>
                    </div>
                  </div>
                  <label className="form-field sm:max-w-xs">
                    <span>Blood glucose (mg/dL)</span>
                    <input
                      inputMode="decimal"
                      max="2000"
                      min="1"
                      name="bloodGlucoseMgDl"
                      placeholder="e.g. 105"
                      step="0.1"
                      type="number"
                    />
                  </label>
                </div>

                <label className="form-field">
                  <span>Note (optional)</span>
                  <textarea
                    maxLength={1000}
                    name="notes"
                    placeholder="Add context like fasting, after breakfast, after walking, or how you felt."
                    rows={2}
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-muted-foreground">
                    Entries are encrypted and visible only to you and your authorized care team.
                  </p>
                  <button
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95 sm:w-auto"
                    style={TEAL_BUTTON_STYLE}
                    type="submit"
                  >
                    Save health update
                  </button>
                </div>
              </form>
            </VitalsFormEnhancer>
            </div>
          </details>

          <SectionCard
            description="Visual summary of your latest weight, BMI, blood pressure, and blood glucose readings."
            title="Health trends"
          >
            <HealthTrendChart points={trendPoints} />
          </SectionCard>

          <SectionCard
            description="Filter between your own home readings and measurements recorded by the clinical team."
            title="Progress history"
          >
            <ProgressHistoryFilter items={historyItems} />
          </SectionCard>

          <SectionCard
            description="Summary notes and follow-up advice saved by doctors from your completed visits."
            title="Consultation history"
          >
            {patient.appointments.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/25 px-5 py-8 text-center">
                <Stethoscope className="size-8 text-muted-foreground/60" />
                <p className="mt-2 text-sm font-medium text-foreground">
                  No consultation summary yet
                </p>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  Once you complete a visit with a Holy Life doctor, diagnosis notes and advice appear here.
                </p>
                <Link
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-3 h-9 px-4")}
                  href="/appointment"
                >
                  Book a consultation
                </Link>
              </div>
            ) : (
              <div className="grid gap-3">
                {patient.appointments.map((appointment) => {
                  const rx = appointment.prescriptions[0] ?? null;
                  return (
                    <Card
                      className="space-y-2.5 border-border bg-card p-4 transition-colors hover:border-zinc-400/80 dark:hover:border-zinc-600"
                      key={appointment.id}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-sm font-semibold text-foreground">
                              {appointment.doctor.name}
                            </strong>
                            <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                              {appointment.code}
                            </span>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {formatDisplayDate(appointment.appointmentDate)}
                          </span>
                        </div>
                        {rx ? (
                          <Link
                            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 px-3 text-xs")}
                            href={`/dashboard/healthcare/prescriptions/${rx.id}`}
                          >
                            View {rx.code}
                          </Link>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-border/70 bg-secondary/25 p-3 sm:grid-cols-2">
                        <div>
                          <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            Diagnosis
                          </span>
                          <p className="mt-0.5 text-xs font-medium text-foreground">
                            {appointment.clinicalEncounter?.diagnosis || "Not specified"}
                          </p>
                        </div>
                        <div>
                          <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            Advice / follow-up
                          </span>
                          <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-foreground">
                            {appointment.clinicalEncounter?.advice || "—"}
                          </p>
                          {appointment.clinicalEncounter?.followUpDate ? (
                            <span className="mt-1 inline-block text-[11px] font-medium text-teal-700 dark:text-teal-300">
                              Follow-up: {formatDisplayDate(appointment.clinicalEncounter.followUpDate)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>

        {/* Right Sidebar Column */}
        <div className="space-y-6 xl:col-span-4">
          <SectionCard
            description="Upcoming and recently overdue follow-up dates from your doctors and prescriptions."
            title="Follow-up reminders"
          >
            <div className="space-y-3">
              {visibleFollowUps.map((item) => {
                const due = dayStartUtc(item.followUpDate);
                const dayDiff = Math.round((due.getTime() - today.getTime()) / 86_400_000);
                const label =
                  dayDiff < 0
                    ? `${Math.abs(dayDiff)} day${Math.abs(dayDiff) === 1 ? "" : "s"} overdue`
                    : dayDiff === 0
                      ? "Due today"
                      : `In ${dayDiff} day${dayDiff === 1 ? "" : "s"}`;
                return (
                  <div
                    className={cn(
                      "rounded-xl border p-3.5",
                      dayDiff < 0
                        ? "border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/30"
                        : dayDiff === 0
                          ? "border-red-200 bg-red-50/70 dark:border-red-900/50 dark:bg-red-950/30"
                          : "border-border bg-secondary/25",
                    )}
                    key={`${item.appointmentId}-${item.followUpDate.toISOString()}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <strong className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                          <CalendarClock className="size-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                          <span>{formatDisplayDate(item.followUpDate)}</span>
                        </strong>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {item.doctorName} · {item.appointmentCode}
                        </p>
                      </div>
                      <StatusBadge tone={dayDiff < 0 ? "warning" : dayDiff === 0 ? "danger" : "info"}>
                        {label}
                      </StatusBadge>
                    </div>
                    {item.prescriptionId ? (
                      <div className="mt-2.5">
                        <ButtonLink
                          href={`/dashboard/healthcare/prescriptions/${item.prescriptionId}`}
                          variant="quiet"
                        >
                          Open {item.prescriptionCode ?? "prescription"}
                        </ButtonLink>
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {visibleFollowUps.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/25 px-4 py-5 text-center text-xs text-muted-foreground">
                  No follow-up reminder is currently scheduled.
                </div>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard
            description="Your active wellness goals, milestones, and upcoming check-ins."
            title="Assigned plans"
          >
            <div className="space-y-3">
              {wellnessPlans.map((enrollment) => (
                <Card
                  className="space-y-3 border-border bg-card p-4"
                  key={enrollment.id}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block truncate text-[11px] font-medium text-muted-foreground">
                        {enrollment.program.coach?.name ?? "Holy Life team"}
                      </span>
                      <h3 className="truncate text-sm font-semibold text-foreground">
                        {enrollment.program.name}
                      </h3>
                    </div>
                    <StatusBadge tone={enrollment.status === "ACTIVE" ? "success" : "info"}>
                      {enrollment.status}
                    </StatusBadge>
                  </div>

                  <ProgressBar label="Progress" value={enrollment.progressPercent} />

                  {enrollment.goal ? (
                    <div className="rounded-lg border border-border/70 bg-secondary/30 p-2.5 text-xs">
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Assigned goal
                      </span>
                      <p className="mt-0.5 text-foreground">{enrollment.goal}</p>
                    </div>
                  ) : null}

                  {enrollment.currentMilestone ? (
                    <div className="flex items-center gap-2 rounded-lg border border-teal-200/70 bg-teal-50/50 px-2.5 py-2 text-xs dark:border-teal-800/50 dark:bg-teal-950/30">
                      <ClipboardCheck className="size-3.5 shrink-0 text-teal-700 dark:text-teal-300" />
                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-teal-800/80 dark:text-teal-300/80">
                          Current milestone
                        </span>
                        <span className="block truncate font-medium text-foreground">
                          {enrollment.currentMilestone.title}
                        </span>
                      </div>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg border border-border/60 bg-secondary/20 px-2.5 py-2">
                      <span className="block text-[10px] text-muted-foreground">Next check-in</span>
                      <strong className="font-semibold text-foreground">
                        {enrollment.nextCheckInAt
                          ? formatDisplayDate(enrollment.nextCheckInAt)
                          : "Not scheduled"}
                      </strong>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-secondary/20 px-2.5 py-2">
                      <span className="block text-[10px] text-muted-foreground">Target date</span>
                      <strong className="font-semibold text-foreground">
                        {enrollment.targetDate ? formatDisplayDate(enrollment.targetDate) : "Not set"}
                      </strong>
                    </div>
                  </div>

                  <Link
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 w-full text-xs")}
                    href={`/dashboard/healthcare/programs/${enrollment.id}`}
                  >
                    Open tracking
                  </Link>
                </Card>
              ))}
              {wellnessPlans.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/25 px-4 py-5 text-center text-xs text-muted-foreground">
                  No assigned wellness plan yet.
                </div>
              ) : null}
              <ButtonLink href="/dashboard/healthcare/programs" variant="secondary">
                Open wellness programs
              </ButtonLink>
            </div>
          </SectionCard>

          <SectionCard title="Patient profile">
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-border/70 bg-secondary/25 p-3">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Patient code
                </span>
                <strong className="mt-0.5 block font-mono text-xs font-semibold text-foreground">
                  {patient.patientCode}
                </strong>
              </div>
              <div className="rounded-lg border border-border/70 bg-secondary/25 p-3">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Blood group
                </span>
                <strong className="mt-0.5 block text-xs font-semibold text-foreground">
                  {patient.bloodGroup ?? "—"}
                </strong>
              </div>
              <div className="col-span-2 rounded-lg border border-border/70 bg-secondary/25 p-3">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Date of birth
                </span>
                <strong className="mt-0.5 block text-xs font-semibold text-foreground">
                  {patient.dateOfBirth ? formatDisplayDate(patient.dateOfBirth) : "Not recorded"}
                </strong>
              </div>
              <div className="rounded-lg border border-border/70 bg-secondary/25 p-3">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Diabetes
                </span>
                <Badge variant={diabetesBadge.variant}>{diabetesBadge.label}</Badge>
              </div>
              <div className="rounded-lg border border-border/70 bg-secondary/25 p-3">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Hypertension
                </span>
                <Badge variant={hypertensionBadge.variant}>{hypertensionBadge.label}</Badge>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Medical history">
            <div className="space-y-2.5 text-xs">
              <div
                className={cn(
                  "rounded-lg border p-3",
                  patient.allergies?.trim()
                    ? "border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/30"
                    : "border-border/70 bg-secondary/25",
                )}
              >
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {patient.allergies?.trim() ? (
                    <ShieldAlert className="size-3.5 text-amber-600 dark:text-amber-400" />
                  ) : null}
                  <span>Allergies</span>
                </span>
                <p className="mt-1 font-medium text-foreground">{display(patient.allergies)}</p>
              </div>
              <div className="rounded-lg border border-border/70 bg-secondary/25 p-3">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Chronic conditions
                </span>
                <p className="mt-1 text-foreground">
                  {display(patient.clinicalProfile?.chronicConditions)}
                </p>
              </div>
              <div className="rounded-lg border border-border/70 bg-secondary/25 p-3">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Current medications
                </span>
                <p className="mt-1 text-foreground">
                  {display(patient.clinicalProfile?.currentMedications)}
                </p>
              </div>
              <div className="rounded-lg border border-border/70 bg-secondary/25 p-3">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Past medical history
                </span>
                <p className="mt-1 text-foreground">
                  {display(patient.clinicalProfile?.pastMedicalHistory)}
                </p>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
