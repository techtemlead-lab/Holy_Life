import Link from "next/link";
import { ArrowLeft, ChevronRight, Hash } from "lucide-react";
import { AppointmentFlash } from "@/components/appointments/appointment-ui";
import { DoctorCreateStudio } from "@/components/appointments/doctor-create-studio";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

async function suggestNextDoctorCode(): Promise<string> {
  const existing = await db.doctorProfile.findMany({
    select: { code: true },
  });
  let maxNum = 0;
  for (const row of existing) {
    const match = /^DOC-(\d+)$/i.exec(row.code.trim());
    if (match) {
      const value = Number.parseInt(match[1] ?? "0", 10);
      if (Number.isFinite(value) && value > maxNum) maxNum = value;
    }
  }
  return `DOC-${String(maxNum + 1).padStart(4, "0")}`;
}

export default async function CreateDoctorPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  await requirePermission("healthcare.doctors.doctor.create", "/admin/healthcare/doctors/create");
  const [params, departments, suggestedCode, maxOrderAgg, linkableUsers] = await Promise.all([
    searchParams,
    db.medicalDepartment.findMany({
      where: { isActive: true },
      select: { id: true, name: true, nameBn: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
    suggestNextDoctorCode(),
    db.doctorProfile.aggregate({
      _max: { displayOrder: true },
    }),
    db.user.findMany({
      where: {
        isSuperAdmin: false,
        status: "ACTIVE",
        email: { not: null },
        doctorProfile: null,
      },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      take: 200,
      select: { id: true, name: true, email: true, status: true },
    }),
  ]);

  const suggestedDisplayOrder = (maxOrderAgg._max.displayOrder ?? 0) + 1;

  return (
    <div className="w-full space-y-6 pb-14">
      <header className="flex flex-col gap-4 border-b border-border/75 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground"
          >
            <Link className="transition hover:text-foreground" href="/admin">
              Admin
            </Link>
            <ChevronRight className="size-3.5 text-muted-foreground/60" />
            <Link className="transition hover:text-foreground" href="/admin/healthcare/doctors">
              Doctors
            </Link>
            <ChevronRight className="size-3.5 text-muted-foreground/60" />
            <span className="font-medium text-foreground">New doctor</span>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-[family-name:var(--font-display-stack)] text-[28px] font-bold leading-tight tracking-[-0.025em] text-foreground sm:text-[32px]">
              Add new doctor
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[12px] font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <Hash className="size-3" />
              {suggestedCode}
            </span>
          </div>

          <p className="max-w-2xl text-[14.5px] leading-relaxed text-muted-foreground">
            Build the doctor&apos;s public profile with live card preview, set their Appointment
            page index, and provision login access in one workspace.
          </p>
        </div>

        <Link
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 text-[13.5px] font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
          href="/admin/healthcare/doctors"
        >
          <ArrowLeft className="size-4" />
          Back to Doctors
        </Link>
      </header>

      <AppointmentFlash error={params.error} success={params.success} />

      <DoctorCreateStudio
        departments={departments}
        linkableUsers={linkableUsers}
        suggestedCode={suggestedCode}
        suggestedDisplayOrder={suggestedDisplayOrder}
      />
    </div>
  );
}
