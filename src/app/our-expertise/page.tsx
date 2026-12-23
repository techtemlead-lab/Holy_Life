import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, RotateCcw, Search, SlidersHorizontal, Stethoscope, X } from "lucide-react";
import { DoctorCard } from "@/components/appointments/appointment-ui";
import { PublicShell } from "@/components/layout/public-shell";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { Separator } from "@/components/ui/separator";
import { listActiveDoctors } from "@/lib/appointments/queries";
import { todayInDhaka } from "@/lib/appointments/time";
import { db } from "@/lib/db";
import { pickLocalized } from "@/lib/cms/site-content";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import { intlLocale } from "@/lib/i18n/config";
import { localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Our Expertise",
  description:
    "Explore Holy Life clinical expertise, active professional profiles, and appointment availability.",
  alternates: { canonical: "/our-expertise" },
};

function buildExpertiseHref(params: { q?: string; department?: string }) {
  const sp = new URLSearchParams();
  if (params.department?.trim()) sp.set("department", params.department.trim());
  if (params.q?.trim()) sp.set("q", params.q.trim());
  const qs = sp.toString();
  return qs ? `/our-expertise?${qs}` : "/our-expertise";
}

export default async function OurExpertisePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; department?: string }>;
}) {
  const query = await searchParams;
  const rawSearch = (query.q ?? "").trim();
  const searchTerm = rawSearch.toLowerCase();
  const departmentSlug = (query.department ?? "").trim();

  const [{ locale }, rawDoctors, departments, siteContent] = await Promise.all([
    getUiPreferences(),
    listActiveDoctors(departmentSlug || null),
    db.medicalDepartment.findMany({
      where: { isActive: true, doctors: { some: { status: "ACTIVE" } } },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        nameBn: true,
        _count: { select: { doctors: { where: { status: "ACTIVE" } } } },
      },
    }),
    getWebsiteContent(),
  ]);

  const doctors = searchTerm
    ? rawDoctors.filter((doctor) =>
        [
          doctor.name,
          doctor.nameBn ?? "",
          doctor.specialization,
          doctor.specializationBn ?? "",
          doctor.qualifications ?? "",
          doctor.department.name,
        ]
          .join(" ")
          .toLowerCase()
          .includes(searchTerm),
      )
    : rawDoctors;

  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const formatCount = (value: number) => new Intl.NumberFormat(numberLocale).format(value);
  const selectedDate = todayInDhaka();
  const activeDepartment = departments.find((dept) => dept.slug === departmentSlug) ?? null;
  const totalDoctorsCount = departments.reduce((sum, dept) => sum + dept._count.doctors, 0);
  const hasFilters = Boolean(searchTerm || departmentSlug);

  return (
    <PublicShell>
      <div className="bg-white text-[#111A18] dark:bg-background dark:text-foreground">
        <section className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[276px_minmax(0,1fr)]">
            {/* Warm-Stone Left Sidebar */}
            <aside className="lg:sticky lg:top-24">
              <div className="space-y-5 rounded-xl border border-[#E3DFD4] bg-[#FAF9F5] p-5 dark:border-slate-800 dark:bg-card">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#111A18] dark:text-white">
                    <SlidersHorizontal className="size-3.5 text-[#0D9488]" />
                    <span>{isBn ? "ফিল্টার ও বিভাগ" : "Filters & Specialties"}</span>
                  </h2>
                  {hasFilters ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      href="/our-expertise"
                    >
                      <RotateCcw className="size-3" />
                      <span>{isBn ? "রিসেট" : "Reset"}</span>
                    </Link>
                  ) : null}
                </div>

                <AutoFilterForm className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label
                      className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400"
                      htmlFor="expertise-filter-q"
                    >
                      {isBn ? "ডাক্তার খুঁজুন" : "Search specialist"}
                    </label>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7A8782]" />
                      <input
                        aria-label={isBn ? "ডাক্তার বা বিভাগ খুঁজুন" : "Search doctors or specialties"}
                        className="h-10 w-full rounded-lg border border-[#D7D2C5] bg-white pl-9 pr-3 text-sm font-medium text-[#111A18] placeholder:text-[#86928D] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        defaultValue={rawSearch}
                        id="expertise-filter-q"
                        name="q"
                        placeholder={
                          isBn
                            ? "নাম বা বিশেষত্ব লিখুন..."
                            : "Name, specialty, or degree..."
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400"
                      htmlFor="expertise-filter-dept"
                    >
                      {uiText(locale, "appointment.department")}
                    </label>
                    <select
                      aria-label={uiText(locale, "appointment.department")}
                      className="h-10 w-full rounded-lg border border-[#D7D2C5] bg-white px-3 text-sm font-medium text-[#111A18] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      defaultValue={departmentSlug}
                      id="expertise-filter-dept"
                      name="department"
                    >
                      <option value="">{uiText(locale, "appointment.allDepartments")}</option>
                      {departments.map((dept) => (
                        <option key={dept.id} value={dept.slug}>
                          {localizedText(locale, dept.name, dept.nameBn)}
                        </option>
                      ))}
                    </select>
                  </div>
                </AutoFilterForm>

                <Separator className="bg-[#E3DFD4] dark:bg-slate-800" />

                <div className="space-y-2.5">
                  <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
                    {isBn ? "বিভাগসমূহ" : "Departments"}
                  </h3>
                  <nav
                    aria-label={isBn ? "ক্লিনিক্যাল বিভাগ" : "Clinical departments"}
                    className="grid grid-cols-2 gap-1.5 lg:flex lg:flex-col lg:gap-1"
                  >
                    <Link
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition",
                        !departmentSlug
                          ? "bg-[#0C2E28] !text-white"
                          : "text-[#3E4C47] hover:bg-white hover:text-[#111A18] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
                      )}
                      href={buildExpertiseHref({ q: rawSearch || undefined })}
                      style={!departmentSlug ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
                    >
                      <span className="truncate">{uiText(locale, "appointment.allDepartments")}</span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                          !departmentSlug
                            ? "bg-white/20 text-white"
                            : "bg-[#EFECE3] text-[#5B6A65] dark:bg-slate-800 dark:text-slate-300",
                        )}
                      >
                        {formatCount(totalDoctorsCount)}
                      </span>
                    </Link>

                    {departments.map((dept) => {
                      const isSelected = departmentSlug === dept.slug;
                      return (
                        <Link
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition",
                            isSelected
                              ? "bg-[#0C2E28] !text-white"
                              : "text-[#3E4C47] hover:bg-white hover:text-[#111A18] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
                          )}
                          href={buildExpertiseHref({
                            department: dept.slug,
                            q: rawSearch || undefined,
                          })}
                          key={dept.id}
                          style={isSelected ? { color: "#ffffff", backgroundColor: "#0C2E28" } : undefined}
                        >
                          <span className="truncate">{localizedText(locale, dept.name, dept.nameBn)}</span>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                              isSelected
                                ? "bg-white/20 text-white"
                                : "bg-[#EFECE3] text-[#5B6A65] dark:bg-slate-800 dark:text-slate-300",
                            )}
                          >
                            {formatCount(dept._count.doctors)}
                          </span>
                        </Link>
                      );
                    })}
                  </nav>
                </div>
              </div>
            </aside>

            {/* Right Specialists Column */}
            <div className="min-w-0 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3DFD4] pb-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="m-0 font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-3xl dark:text-[#F5F3EE]">
                    {pickLocalized(locale, siteContent.pageHeaders.doctorsTitle, uiText(locale, "doctors.title"))}
                  </h1>
                  <span className="information-first-stat inline-flex items-center gap-1 rounded-full border border-[#E3DFD4] bg-[#FAF9F5] px-2.5 py-0.5 font-mono text-xs font-medium text-[#5B6A65] dark:border-slate-700 dark:bg-card dark:text-slate-300">
                    <strong className="text-[#111A18] dark:text-white">
                      {formatCount(doctors.length)}
                    </strong>{" "}
                    {uiText(locale, "appointment.activeDoctors")}
                  </span>
                  {activeDepartment ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full border border-[#E3DFD4] bg-[#F7F5EF] px-2.5 py-0.5 text-xs font-semibold text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-slate-700 dark:bg-slate-900 dark:text-teal-200"
                      href={buildExpertiseHref({ q: rawSearch || undefined })}
                    >
                      <span>{localizedText(locale, activeDepartment.name, activeDepartment.nameBn)}</span>
                      <X className="size-3" />
                    </Link>
                  ) : null}
                  {rawSearch ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full border border-[#E3DFD4] bg-[#F7F5EF] px-2.5 py-0.5 text-xs font-medium text-[#3E4C47] transition hover:border-[#0C2E28] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      href={buildExpertiseHref({ department: departmentSlug || undefined })}
                    >
                      <span>&ldquo;{rawSearch}&rdquo;</span>
                      <X className="size-3" />
                    </Link>
                  ) : null}
                </div>

                <Link
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold !text-white transition hover:opacity-95"
                  href="/appointment"
                  style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                >
                  <span>{uiText(locale, "appointment.book")}</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>

              {doctors.length ? (
                <div className="grid grid-cols-1 overflow-hidden rounded-xl border-l border-t border-[#E3DFD4] bg-white sm:grid-cols-2 xl:grid-cols-3 dark:border-slate-800 dark:bg-card">
                  {doctors.map((doctor, index) => (
                    <DoctorCard
                      doctor={doctor}
                      index={index}
                      key={doctor.id}
                      locale={locale}
                      selectedDate={selectedDate}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D7D2C5] bg-[#FAF9F5] px-6 py-16 text-center dark:border-slate-700 dark:bg-card">
                  <span className="mb-3 inline-flex size-12 items-center justify-center rounded-xl border border-[#E3DFD4] bg-white text-[#0D9488] dark:border-slate-700 dark:bg-slate-900">
                    <Stethoscope className="size-6" />
                  </span>
                  <h2 className="text-lg font-semibold text-[#111A18] dark:text-white">
                    {uiText(locale, "doctors.emptyTitle")}
                  </h2>
                  <p className="mt-1 max-w-md text-sm text-[#5B6A65] dark:text-slate-400">
                    {uiText(locale, "doctors.emptyDescription")}
                  </p>
                  <Link
                    className="mt-5 inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-5 text-xs font-semibold !text-white transition hover:opacity-95"
                    href="/our-expertise"
                    style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                  >
                    <RotateCcw className="size-3.5" />
                    <span>{uiText(locale, "commerce.resetFilters")}</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}

