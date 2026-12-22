import Link from "next/link";
import { ArrowRight, ArrowUpRight, Banknote } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/panel-ui";
import {
  appointmentStatusLabel,
  appointmentStatusTone,
  type AppointmentStatusValue,
} from "@/lib/appointments/status";
import { formatDisplayTime } from "@/lib/appointments/time";
import { intlLocale, type Locale } from "@/lib/i18n/config";
import { localizedOptionalText, localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";

export function AppointmentStatusBadge({ status }: { status: AppointmentStatusValue }) {
  return <StatusBadge tone={appointmentStatusTone(status)}>{appointmentStatusLabel(status)}</StatusBadge>;
}

export function AppointmentFlash({
  success,
  error,
}: {
  success?: string | null;
  error?: string | null;
}) {
  if (!success && !error) return null;
  return (
    <div
      className={`appointment-flash mb-5 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
        error
          ? "is-error border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          : "is-success border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
      }`}
      role={error ? "alert" : "status"}
    >
      <Icon name={error ? "shield" : "activity"} size={18} />
      <span>{error ?? success}</span>
    </div>
  );
}

export function DoctorAvatar({
  name,
  imageUrl,
  size = "large",
}: {
  name: string;
  imageUrl?: string | null;
  size?: "small" | "large";
}) {
  const initials = name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const databaseImageUrl = imageUrl?.startsWith("/api/doctors/") ? imageUrl : null;
  const dim = size === "small" ? "size-11 text-sm" : "size-16 text-lg";
  return databaseImageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={name}
      className={`doctor-avatar doctor-avatar-${size} ${dim} shrink-0 rounded-xl border border-[#E3DFD4] object-cover object-top`}
      src={databaseImageUrl}
    />
  ) : (
    <span
      aria-label={name}
      className={`doctor-avatar doctor-avatar-${size} doctor-avatar-fallback inline-flex ${dim} shrink-0 items-center justify-center rounded-xl bg-[#0C2E28] font-[family-name:var(--font-editorial),Georgia,serif] font-medium text-white`}
    >
      {initials || "DR"}
    </span>
  );
}

export function DoctorCard({
  doctor,
  selectedDate,
  locale = "en",
  index,
}: {
  doctor: {
    id: string;
    slug: string;
    name: string;
    nameBn: string | null;
    designation: string;
    designationBn: string | null;
    specialization: string;
    specializationBn: string | null;
    qualifications: string | null;
    qualificationsBn: string | null;
    experienceYears: number;
    consultationFee: { toString(): string } | number | string;
    imageUrl: string | null;
    location: string | null;
    locationBn: string | null;
    roomLabel: string | null;
    roomLabelBn: string | null;
    isFeatured: boolean;
    department: { name: string; nameBn: string | null };
  };
  selectedDate: string;
  locale?: Locale;
  index?: number;
}) {
  const numberLocale = intlLocale(locale);
  const name = localizedText(locale, doctor.name, doctor.nameBn);
  const departmentName = localizedText(locale, doctor.department.name, doctor.department.nameBn);
  const designation = localizedText(locale, doctor.designation, doctor.designationBn);
  const specialization = localizedText(locale, doctor.specialization, doctor.specializationBn);
  const qualifications = localizedOptionalText(locale, doctor.qualifications, doctor.qualificationsBn);
  const location = localizedOptionalText(locale, doctor.location, doctor.locationBn);
  const roomLabel = localizedOptionalText(locale, doctor.roomLabel, doctor.roomLabelBn);
  const databaseImageUrl = doctor.imageUrl?.startsWith("/api/doctors/") ? doctor.imageUrl : null;
  const initials = name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const num = index !== undefined ? String(index + 1).padStart(2, "0") : null;
  const profileHref = `/our-expertise/${doctor.slug}`;
  const bookingHref = `/appointment?doctorId=${encodeURIComponent(doctor.id)}&date=${selectedDate}#book`;
  const placeLine = [location, roomLabel].filter(Boolean).join(" · ");

  return (
    <article className="group flex h-full flex-col justify-between border-b border-r border-[#E3DFD4] bg-white p-5 transition-colors hover:bg-[#F7F5EF] dark:border-slate-800 dark:bg-card dark:hover:bg-slate-900/50">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex min-w-0 items-center gap-2">
            {num ? <span className="font-mono font-semibold text-[#7A8782]">{num}</span> : null}
            <span className="truncate text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#0D9488]">
              {departmentName}
            </span>
            {doctor.isFeatured ? (
              <Badge
                className="h-5 shrink-0 rounded-full border-[#CFE2DC] bg-[#F3F8F6] px-2 text-[10px] font-medium text-[#0C2E28] dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300"
                variant="outline"
              >
                {uiText(locale, "appointment.featured")}
              </Badge>
            ) : null}
          </div>
          <Link aria-label={name} className="shrink-0" href={profileHref}>
            <ArrowUpRight className="size-4 text-[#0C2E28]/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0D9488] dark:text-slate-400" />
          </Link>
        </div>

        <Link
          aria-label={name}
          className="relative block aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#EFECE3] dark:bg-slate-800"
          href={profileHref}
        >
          {databaseImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt={name}
              className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
              decoding="async"
              loading="eager"
              src={databaseImageUrl}
              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 18%" }}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#EAF4F1] to-[#DCEBE7] dark:from-slate-800 dark:to-teal-950/50">
              <span className="flex size-16 items-center justify-center rounded-full bg-[#0C2E28] font-[family-name:var(--font-editorial),Georgia,serif] text-xl font-medium text-white">
                {initials || "DR"}
              </span>
            </div>
          )}
        </Link>

        <div>
          <h3 className="truncate text-[17px] font-semibold tracking-tight text-[#111A18] dark:text-white">
            <Link className="transition-colors hover:text-[#0D9488]" href={profileHref}>
              {name}
            </Link>
          </h3>
          <p className="mt-0.5 line-clamp-1 text-xs text-[#5B6A65] dark:text-slate-400">
            {designation} · {specialization}
          </p>
          <p className="mt-1 line-clamp-1 text-xs text-[#7A8782] dark:text-slate-500">
            {new Intl.NumberFormat(numberLocale).format(doctor.experienceYears)}{" "}
            {uiText(locale, "appointment.yearsExperience")}
            {placeLine || qualifications ? ` · ${placeLine || qualifications}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#ECE8DE] pt-3 dark:border-slate-800">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold tabular-nums text-[#111A18] dark:text-white">
          <Banknote className="size-3.5 text-[#0D9488]" />
          ৳{Number(doctor.consultationFee).toLocaleString(numberLocale)}
        </span>
        <div className="flex items-center gap-3.5 text-xs font-semibold">
          <Link
            className="!text-[#5B6A65] transition hover:!text-[#0C2E28] dark:!text-slate-400 dark:hover:!text-teal-200"
            href={profileHref}
          >
            {uiText(locale, "appointment.viewProfile")}
          </Link>
          <Link
            className="inline-flex items-center gap-1 !text-[#0C2E28] transition hover:!text-[#0D9488] dark:!text-teal-300"
            href={bookingHref}
          >
            <span>{uiText(locale, "appointment.checkAvailability")}</span>
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function SlotPicker({
  slots,
  selected,
  name = "startTime",
  locale = "en",
  required = true,
}: {
  slots: Array<{ startTime: string; endTime: string; available: number; capacity: number }>;
  selected?: string | null;
  name?: string;
  locale?: Locale;
  required?: boolean;
}) {
  const numberLocale = intlLocale(locale);
  if (!slots.length) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#D7D2C5] bg-[#FAF9F5] p-4 text-sm text-[#5B6A65] dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
        <Icon name="calendar" size={20} />
        <div>
          <strong className="block font-semibold text-[#111A18] dark:text-white">
            {uiText(locale, "appointment.noSlots")}
          </strong>
          <span className="text-xs">{uiText(locale, "appointment.selectAnother")}</span>
        </div>
      </div>
    );
  }
  return (
    <div
      aria-label={uiText(locale, "appointment.availability")}
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4"
      role="radiogroup"
    >
      {slots.map((slot) => (
        <label
          className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border px-3 py-2.5 text-center transition ${
            slot.available <= 0
              ? "cursor-not-allowed border-[#ECE8DE] bg-[#FAF9F5]/60 text-[#9CA7A2] opacity-60 dark:border-slate-800 dark:bg-slate-900/30"
              : "border-[#E3DFD4] bg-[#FAF9F5] text-[#111A18] hover:border-[#0C2E28] has-[:checked]:border-[#0C2E28] has-[:checked]:bg-[#0C2E28] has-[:checked]:text-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          }`}
          key={slot.startTime}
        >
          <input
            className="sr-only"
            defaultChecked={selected === slot.startTime}
            disabled={slot.available <= 0}
            name={name}
            required={required}
            type="radio"
            value={slot.startTime}
          />
          <strong className="text-xs font-semibold tabular-nums">
            {formatDisplayTime(slot.startTime, numberLocale)}
          </strong>
          <small className="mt-0.5 text-[10.5px] opacity-80">
            {slot.available > 0
              ? `${new Intl.NumberFormat(numberLocale).format(slot.available)} ${uiText(locale, "appointment.available")}`
              : uiText(locale, "appointment.full")}
          </small>
        </label>
      ))}
    </div>
  );
}

export function AppointmentMeta({ children }: { children: ReactNode }) {
  return <div className="appointment-meta-grid">{children}</div>;
}

export function AppointmentMetaItem({
  icon,
  label,
  value,
}: {
  icon: "calendar" | "appointment" | "doctor" | "home" | "users" | "activity";
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="appointment-meta-item">
      <Icon name={icon} size={18} />
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}
