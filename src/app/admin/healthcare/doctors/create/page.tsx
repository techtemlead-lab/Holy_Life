import Link from "next/link";
import { ArrowLeft, Calendar, ChevronRight, ShieldCheck, Stethoscope } from "lucide-react";
import { AppointmentFlash } from "@/components/appointments/appointment-ui";
import { DoctorForm } from "@/components/appointments/doctor-form";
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
  const [params, departments, suggestedCode, linkableUsers] = await Promise.all([
    searchParams,
    db.medicalDepartment.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
    suggestNextDoctorCode(),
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

  return (
    <div className="w-full space-y-5 pb-12">
      {/* Clean Elevated Header */}
      <header className="rounded-2xl border border-border/75 bg-card p-5 shadow-2xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
              <Link className="transition hover:text-foreground" href="/admin">
                Admin
              </Link>
              <ChevronRight className="size-3 text-muted-foreground/60" />
              <Link className="transition hover:text-foreground" href="/admin/healthcare/doctors">
                Doctors
              </Link>
              <ChevronRight className="size-3 text-muted-foreground/60" />
              <span className="font-medium text-foreground">Add doctor</span>
            </nav>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
              Add new doctor
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Create the doctor&apos;s public profile, consultation fees, and login credentials (Email &amp; Password) in one step.
            </p>
          </div>

          <Link
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
            href="/admin/healthcare/doctors"
          >
            <ArrowLeft className="size-3.5" />
            All doctors
          </Link>
        </div>

        {/* 3-Step Flow Indicator */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-4 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <Stethoscope className="size-3.5" />
            1. Profile &amp; Fees
          </span>
          <ChevronRight className="size-3.5 text-muted-foreground/60" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <ShieldCheck className="size-3.5" />
            2. Login Account (Email &amp; Password)
          </span>
          <ChevronRight className="size-3.5 text-muted-foreground/60" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/50 px-3 py-1 font-medium text-muted-foreground">
            <Calendar className="size-3.5" />
            3. Weekly Schedule (next)
          </span>
        </div>
      </header>

      <AppointmentFlash error={params.error} success={params.success} />

      <DoctorForm
        action="/api/admin/healthcare/doctors"
        departments={departments}
        linkableUsers={linkableUsers}
        submitLabel="Create doctor & account"
        suggestedCode={suggestedCode}
      />
    </div>
  );
}
