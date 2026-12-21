import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type PrescriptionSheetItem = {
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

export type PrescriptionSheetProps = {
  code: string;
  version: number;
  status: string;
  appointmentCode: string;
  visitDateLabel: string;
  followUpDateLabel: string | null;
  signedAtLabel: string | null;
  signedByName: string | null;
  voidedAtLabel?: string | null;
  voidReason?: string | null;
  doctor: {
    name: string;
    qualifications?: string | null;
    specialization?: string | null;
    departmentName?: string | null;
    roomLabel?: string | null;
    location?: string | null;
  };
  patient: {
    name: string;
    patientCode: string;
    phone?: string | null;
    gender?: string | null;
    dateOfBirth?: Date | null;
    bloodGroup?: string | null;
    allergies?: string | null;
  };
  symptoms?: string | null;
  diagnosis?: string | null;
  notes?: string | null;
  advice?: string | null;
  lifestyleAdvice?: string | null;
  dietAdvice?: string | null;
  exerciseAdvice?: string | null;
  investigationAdvice?: string | null;
  items: PrescriptionSheetItem[];
  sectionLabels?: {
    investigation: string;
    lifestyle: string;
    diet: string;
    exercise: string;
  };
  medicationsListClassName?: string;
};

const IGNORED_ALLERGIES = new Set([
  "",
  "none",
  "nil",
  "n/a",
  "na",
  "no",
  "not recorded",
  "none recorded",
]);

function computePatientAge(dateOfBirth: Date | null | undefined): string | null {
  if (!dateOfBirth) return null;
  const birth = new Date(dateOfBirth);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0) return null;
  return months > 0 ? `${years}y ${months}m` : `${years}y`;
}

function formatGender(value: string | null | undefined): string | null {
  if (!value) return null;
  return value
    .toLowerCase()
    .split("_")
    .map((part) => (part[0] ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

function statusBadgeProps(status: string): {
  label: string;
  variant: "success" | "warning" | "destructive" | "secondary";
} {
  switch (status) {
    case "SIGNED":
      return { label: "Verified & Signed", variant: "success" };
    case "DRAFT":
      return { label: "Draft · Unsigned", variant: "warning" };
    case "VOIDED":
      return { label: "Voided", variant: "destructive" };
    default:
      return { label: status, variant: "secondary" };
  }
}

export function PrescriptionSheet({
  code,
  version,
  status,
  appointmentCode,
  visitDateLabel,
  followUpDateLabel,
  signedAtLabel,
  signedByName,
  voidedAtLabel,
  voidReason,
  doctor,
  patient,
  symptoms,
  diagnosis,
  notes,
  advice,
  lifestyleAdvice,
  dietAdvice,
  exerciseAdvice,
  investigationAdvice,
  items,
  sectionLabels = {
    investigation: "Investigation advice",
    lifestyle: "Lifestyle advice",
    diet: "Diet advice",
    exercise: "Exercise advice",
  },
  medicationsListClassName,
}: PrescriptionSheetProps) {
  const ageLabel = computePatientAge(patient.dateOfBirth);
  const genderLabel = formatGender(patient.gender);
  const ageGenderText = [ageLabel, genderLabel].filter(Boolean).join(" · ") || "Not specified";
  const allergyText = patient.allergies?.trim() ?? "";
  const showAllergyAlert = Boolean(allergyText) && !IGNORED_ALLERGIES.has(allergyText.toLowerCase());
  const badge = statusBadgeProps(status);

  const investigationLines = (investigationAdvice ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const chamberLine = [
    doctor.location || "Holy Life Integrated Wellness & Healthcare",
    doctor.roomLabel,
  ]
    .filter(Boolean)
    .join(" · ");

  const subAdviceRows = [
    { label: sectionLabels.lifestyle, value: lifestyleAdvice?.trim() || null },
    { label: sectionLabels.diet, value: dietAdvice?.trim() || null },
    { label: sectionLabels.exercise, value: exerciseAdvice?.trim() || null },
  ].filter((row): row is { label: string; value: string } => Boolean(row.value));

  return (
    <article
      aria-label={`Prescription ${code}`}
      className="overflow-hidden rounded-2xl border border-zinc-200 border-t-4 border-t-emerald-700 bg-white text-zinc-900 shadow-sm dark:border-zinc-800 dark:border-t-emerald-500 dark:bg-zinc-950 dark:text-zinc-100"
    >
      {/* Doctor Letterhead Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 px-5 py-5 sm:px-6 dark:border-zinc-800">
        <div className="flex min-w-0 items-start gap-3.5">
          <div
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-lg font-bold tracking-tight text-white shadow-xs dark:bg-emerald-600"
          >
            HL
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
              {doctor.name}
            </h2>
            {doctor.qualifications ? (
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {doctor.qualifications}
              </p>
            ) : null}
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {[doctor.specialization, doctor.departmentName].filter(Boolean).join(" · ")}
            </p>
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">{chamberLine}</p>
          </div>
        </div>

        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <Badge variant={badge.variant}>{badge.label}</Badge>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            <span>{code}</span>
            <span className="text-zinc-400">·</span>
            <span>v{version}</span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Date: <strong className="font-medium text-zinc-800 dark:text-zinc-200">{visitDateLabel}</strong>
            {" · "}
            Visit: <span className="font-mono">{appointmentCode}</span>
          </p>
        </div>
      </header>

      {/* Patient Strip */}
      <section
        aria-label="Patient information"
        className="grid grid-cols-2 gap-3 border-b border-zinc-200 bg-zinc-50/90 px-5 py-3.5 text-xs sm:grid-cols-5 sm:px-6 dark:border-zinc-800 dark:bg-zinc-900/60"
      >
        <div className="min-w-0 space-y-0.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Patient Name
          </span>
          <strong className="block truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {patient.name}
          </strong>
        </div>
        <div className="min-w-0 space-y-0.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Patient ID
          </span>
          <strong className="block truncate font-mono text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            {patient.patientCode}
          </strong>
        </div>
        <div className="min-w-0 space-y-0.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Age / Gender
          </span>
          <strong className="block truncate text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            {ageGenderText}
          </strong>
        </div>
        <div className="min-w-0 space-y-0.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Blood Group
          </span>
          <strong className="block truncate text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            {patient.bloodGroup || "—"}
          </strong>
        </div>
        <div className="min-w-0 space-y-0.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Mobile
          </span>
          <strong className="block truncate font-mono text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            {patient.phone || "—"}
          </strong>
        </div>
      </section>

      {showAllergyAlert ? (
        <div
          className="flex items-center gap-2 border-b border-red-200 bg-red-50 px-5 py-2 text-xs font-medium text-red-800 sm:px-6 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
          role="note"
        >
          <Icon name="shield" size={14} />
          <span>
            <strong>Documented Allergies:</strong> {allergyText}
          </span>
        </div>
      ) : null}

      {/* Authentic 2-Column Prescription Body */}
      <div className="grid grid-cols-1 md:grid-cols-12">
        {/* Left Clinical Margin (33%) */}
        <aside className="space-y-5 border-b border-zinc-200 bg-zinc-50/45 p-5 sm:p-6 md:col-span-4 md:border-r md:border-b-0 dark:border-zinc-800 dark:bg-zinc-900/25">
          {symptoms?.trim() ? (
            <section className="space-y-1.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                C/C · Chief Complaints
              </h3>
              <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                {symptoms.trim()}
              </p>
            </section>
          ) : null}

          <section className="space-y-1.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Diagnosis
            </h3>
            {diagnosis?.trim() ? (
              <p className="whitespace-pre-line text-sm font-semibold leading-snug text-zinc-900 dark:text-zinc-100">
                {diagnosis.trim()}
              </p>
            ) : (
              <p className="text-xs italic text-zinc-400 dark:text-zinc-500">Clinical assessment recorded</p>
            )}
          </section>

          {notes?.trim() ? (
            <section className="space-y-1.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                O/E · Clinical Notes
              </h3>
              <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                {notes.trim()}
              </p>
            </section>
          ) : null}

          <section className="space-y-2 border-t border-zinc-200/80 pt-4 dark:border-zinc-800">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {sectionLabels.investigation}
            </h3>
            {investigationLines.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-zinc-800 dark:text-zinc-200">
                {investigationLines.map((line, index) => (
                  <li
                    className="flex items-start gap-2 rounded-md border border-zinc-200/80 bg-white px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-950"
                    key={`${line}-${index}`}
                  >
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" aria-hidden="true" />
                    <span className="leading-snug">{line}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs italic text-zinc-400 dark:text-zinc-500">No laboratory test advised</p>
            )}
          </section>

          <section className="border-t border-zinc-200/80 pt-4 dark:border-zinc-800">
            <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <span className="text-emerald-700 dark:text-emerald-400" aria-hidden="true">
                <Icon name="calendar" size={16} />
              </span>
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  Next Visit / Follow-up
                </span>
                <strong className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {followUpDateLabel ?? "As advised"}
                </strong>
              </div>
            </div>
          </section>
        </aside>

        {/* Right Rx Medications & Advice Column (67%) */}
        <div className="flex flex-col justify-between space-y-6 p-5 sm:p-6 md:col-span-8">
          <div className="space-y-5">
            {/* Rx Header */}
            <div className="flex items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <div className="flex items-baseline gap-2.5">
                <span
                  aria-hidden="true"
                  className="font-serif text-4xl font-bold leading-none text-emerald-800 dark:text-emerald-400"
                >
                  ℞
                </span>
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wide text-zinc-900 dark:text-zinc-100">
                    Medications
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Follow dosage schedule carefully
                  </p>
                </div>
              </div>
              <Badge variant="secondary">
                {items.length} {items.length === 1 ? "medicine" : "medicines"}
              </Badge>
            </div>

            {/* Numbered Medicines List */}
            {items.length > 0 ? (
              <ol className={cn("divide-y divide-zinc-200/80 dark:divide-zinc-800", medicationsListClassName)}>
                {items.map((item, index) => (
                  <li className="py-3.5 first:pt-1 last:pb-1" key={item.id}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 items-baseline gap-2.5">
                        <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-zinc-100 px-1.5 text-[11px] font-bold tabular-nums text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <strong className="text-[15px] font-semibold text-zinc-950 dark:text-zinc-50">
                              {item.medicineName}
                            </strong>
                            {item.strength ? (
                              <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                {item.strength}
                              </span>
                            ) : null}
                            {item.genericName ? (
                              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                ({item.genericName})
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        <span>{item.duration}</span>
                        {item.quantity ? (
                          <span className="ml-1.5 text-zinc-500 dark:text-zinc-400">
                            · Qty {item.quantity}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pl-7 text-xs text-zinc-600 dark:text-zinc-400">
                      <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                        {item.frequency}
                      </span>
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">{item.dose}</span>
                      {item.route ? (
                        <>
                          <span className="text-zinc-300 dark:text-zinc-700">·</span>
                          <span>{item.route}</span>
                        </>
                      ) : null}
                      {item.instructions ? (
                        <>
                          <span className="text-zinc-300 dark:text-zinc-700">·</span>
                          <span className="font-medium text-zinc-700 dark:text-zinc-300">
                            {item.instructions}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="rounded-lg border border-dashed border-zinc-200 p-4 text-xs text-zinc-500 dark:border-zinc-800">
                No medicines listed on this version.
              </p>
            )}

            {/* Advice / উপদেশ */}
            <section className="space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Advice / উপদেশ
              </h3>

              {advice?.trim() ? (
                <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-sm leading-relaxed whitespace-pre-line text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-100">
                  {advice.trim()}
                </div>
              ) : (
                <p className="text-xs italic text-zinc-400 dark:text-zinc-500">
                  Follow medication timings and contact Holy Life if symptoms persist.
                </p>
              )}

              {subAdviceRows.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {subAdviceRows.map((row) => (
                    <div
                      className="rounded-lg border border-zinc-200/80 bg-white p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                      key={row.label}
                    >
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        {row.label}
                      </span>
                      <p className="mt-1 whitespace-pre-line leading-snug text-zinc-800 dark:text-zinc-200">
                        {row.value}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          </div>

          {/* Signature & Verification Footer */}
          <footer className="mt-auto flex flex-wrap items-end justify-between gap-4 border-t border-dashed border-zinc-300 pt-5 dark:border-zinc-700">
            <div className="space-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              {status === "SIGNED" ? (
                <p className="font-medium text-emerald-700 dark:text-emerald-400">
                  Digitally signed by {signedByName ?? doctor.name}
                  {signedAtLabel ? ` · ${signedAtLabel}` : ""}
                </p>
              ) : status === "VOIDED" ? (
                <p className="font-medium text-red-700 dark:text-red-400">
                  Voided{voidedAtLabel ? ` · ${voidedAtLabel}` : ""}
                  {voidReason ? ` (${voidReason})` : ""}
                </p>
              ) : (
                <p className="font-medium text-amber-700 dark:text-amber-400">
                  Draft preview · Pending doctor signature
                </p>
              )}
              <p>Holy Life · Integrated Health, Fitness &amp; Wellness Platform</p>
            </div>

            <div className="ml-auto w-48 border-t border-zinc-400 pt-1.5 text-right dark:border-zinc-600">
              <strong className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {doctor.name}
              </strong>
              <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                Authorized Prescriber
              </span>
            </div>
          </footer>
        </div>
      </div>
    </article>
  );
}
