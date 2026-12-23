import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  ClipboardCheck,
  PlayCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { CourseCard } from "@/components/learning/course-card";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { MobileFilterDrawer } from "@/components/ui/mobile-filter-drawer";
import { Separator } from "@/components/ui/separator";
import { db } from "@/lib/db";
import { pickLocalized } from "@/lib/cms/site-content";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import { intlLocale } from "@/lib/i18n/config";
import { courseLevelLabel, localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";
import { listPublishedCourses } from "@/lib/learning/queries";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Courses",
  description: "Practical health, wellness and professional learning from Holy Life.",
};

type CoursesQuery = {
  category?: string;
  q?: string;
  price?: string;
  level?: string;
};

function buildCoursesHref(params: Record<string, string | undefined>) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && value.trim()) sp.set(key, value.trim());
  }
  const qs = sp.toString();
  return qs ? `/courses?${qs}` : "/courses";
}

function normalizePrice(value?: string): "all" | "free" | "paid" {
  return value === "free" || value === "paid" ? value : "all";
}

function normalizeLevel(value?: string): "" | "BEGINNER" | "INTERMEDIATE" | "ADVANCED" {
  return value === "BEGINNER" || value === "INTERMEDIATE" || value === "ADVANCED" ? value : "";
}

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<CoursesQuery>;
}) {
  const query = await searchParams;
  const activeCategorySlug = query.category?.trim() || "";
  const searchTerm = query.q?.trim() || "";
  const priceFilter = normalizePrice(query.price);
  const levelFilter = normalizeLevel(query.level);

  const [{ locale }, rawCourses, categories, siteContent] = await Promise.all([
    getUiPreferences(),
    listPublishedCourses({
      category: activeCategorySlug || undefined,
      q: searchTerm || undefined,
    }),
    db.courseCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { courses: { where: { status: "PUBLISHED" } } } } },
    }),
    getWebsiteContent(),
  ]);

  const courses = rawCourses.filter((course) => {
    const price = Number(course.price);
    if (priceFilter === "free" && price !== 0) return false;
    if (priceFilter === "paid" && price <= 0) return false;
    if (levelFilter && course.level !== levelFilter) return false;
    return true;
  });

  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const formatCount = (value: number) => new Intl.NumberFormat(numberLocale).format(value);
  const activeCategory = categories.find((cat) => cat.slug === activeCategorySlug) ?? null;
  const totalCatalogCount = categories.reduce((sum, cat) => sum + cat._count.courses, 0);
  const hasActiveFilters = Boolean(
    searchTerm || activeCategorySlug || priceFilter !== "all" || levelFilter,
  );
  const activeFilterCount = [
    Boolean(searchTerm),
    Boolean(activeCategorySlug),
    priceFilter !== "all",
    Boolean(levelFilter),
  ].filter(Boolean).length;

  const renderFilterPanel = (idPrefix: "desktop" | "mobile") => {
    const isDrawer = idPrefix === "mobile";
    return (
      <div
        className={cn(
          "space-y-5",
          !isDrawer &&
            "rounded-xl border border-[#E3DFD4] bg-[#FAF9F5] p-5 dark:border-slate-800 dark:bg-card",
        )}
      >
        {!isDrawer ? (
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#111A18] dark:text-white">
              <SlidersHorizontal className="size-3.5 text-[#0D9488]" />
              <span>{isBn ? "ফিল্টার ও বিভাগ" : "Filters & Categories"}</span>
            </h2>
            {hasActiveFilters ? (
              <Link
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                href="/courses"
              >
                <RotateCcw className="size-3" />
                <span>{isBn ? "রিসেট" : "Reset"}</span>
              </Link>
            ) : null}
          </div>
        ) : null}

        <AutoFilterForm className="space-y-3.5">
          <input name="category" type="hidden" value={activeCategorySlug} />

          <div className="space-y-1.5">
            <label
              className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400"
              htmlFor={`${idPrefix}-courses-filter-q`}
            >
              {uiText(locale, "learning.searchCourses")}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7A8782]" />
              <input
                aria-label={uiText(locale, "learning.searchCourses")}
                className="h-10 w-full rounded-lg border border-[#D7D2C5] bg-white pl-9 pr-3 text-sm font-medium text-[#111A18] placeholder:text-[#86928D] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                defaultValue={searchTerm}
                id={`${idPrefix}-courses-filter-q`}
                name="q"
                placeholder={uiText(locale, "learning.searchPlaceholder")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400"
              htmlFor={`${idPrefix}-courses-filter-price`}
            >
              {isBn ? "ফি ধরন" : "Price"}
            </label>
            <select
              aria-label={isBn ? "ফি ধরন" : "Filter by price"}
              className="h-10 w-full rounded-lg border border-[#D7D2C5] bg-white px-3 text-sm font-medium text-[#111A18] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              defaultValue={priceFilter}
              id={`${idPrefix}-courses-filter-price`}
              name="price"
            >
              <option value="all">{isBn ? "সব কোর্স" : "All courses"}</option>
              <option value="free">{isBn ? "ফ্রি কোর্স" : "Free only"}</option>
              <option value="paid">{isBn ? "পেইড কোর্স" : "Paid only"}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400"
              htmlFor={`${idPrefix}-courses-filter-level`}
            >
              {isBn ? "লেভেল" : "Level"}
            </label>
            <select
              aria-label={isBn ? "কোর্সের লেভেল" : "Filter by level"}
              className="h-10 w-full rounded-lg border border-[#D7D2C5] bg-white px-3 text-sm font-medium text-[#111A18] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              defaultValue={levelFilter}
              id={`${idPrefix}-courses-filter-level`}
              name="level"
            >
              <option value="">{isBn ? "সব লেভেল" : "All levels"}</option>
              <option value="BEGINNER">{courseLevelLabel(locale, "BEGINNER")}</option>
              <option value="INTERMEDIATE">{courseLevelLabel(locale, "INTERMEDIATE")}</option>
              <option value="ADVANCED">{courseLevelLabel(locale, "ADVANCED")}</option>
            </select>
          </div>
        </AutoFilterForm>

        <Separator className="bg-[#E3DFD4] dark:bg-slate-800" />

        <div className="space-y-2.5">
          <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
            {isBn ? "বিভাগসমূহ" : "Categories"}
          </h3>
          <nav
            aria-label={isBn ? "কোর্সের বিভাগ" : "Course categories"}
            className={cn(isDrawer ? "flex flex-col gap-1" : "grid grid-cols-2 gap-1.5 lg:flex lg:flex-col lg:gap-1")}
          >
            <Link
              className={cn(
                "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition",
                !activeCategorySlug
                  ? "bg-[#0C2E28] !text-white"
                  : "text-[#3E4C47] hover:bg-white hover:text-[#111A18] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
              )}
              href={buildCoursesHref({
                q: searchTerm || undefined,
                price: priceFilter !== "all" ? priceFilter : undefined,
                level: levelFilter || undefined,
              })}
              style={
                !activeCategorySlug
                  ? { color: "#ffffff", backgroundColor: "#0C2E28" }
                  : undefined
              }
            >
              <span className="truncate">{uiText(locale, "learning.allCategories")}</span>
              <span
                className={cn(
                  "shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                  !activeCategorySlug
                    ? "bg-white/20 text-white"
                    : "bg-[#EFECE3] text-[#5B6A65] dark:bg-slate-800 dark:text-slate-300",
                )}
              >
                {formatCount(totalCatalogCount)}
              </span>
            </Link>

            {categories.map((cat) => {
              const isSelected = activeCategorySlug === cat.slug;
              return (
                <Link
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition",
                    isSelected
                      ? "bg-[#0C2E28] !text-white"
                      : "text-[#3E4C47] hover:bg-white hover:text-[#111A18] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
                  )}
                  href={buildCoursesHref({
                    category: cat.slug,
                    q: searchTerm || undefined,
                    price: priceFilter !== "all" ? priceFilter : undefined,
                    level: levelFilter || undefined,
                  })}
                  key={cat.id}
                  style={
                    isSelected
                      ? { color: "#ffffff", backgroundColor: "#0C2E28" }
                      : undefined
                  }
                >
                  <span className="truncate">
                    {localizedText(locale, cat.name, cat.nameBn)}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                      isSelected
                        ? "bg-white/20 text-white"
                        : "bg-[#EFECE3] text-[#5B6A65] dark:bg-slate-800 dark:text-slate-300",
                    )}
                  >
                    {formatCount(cat._count.courses)}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    );
  };

  return (
    <PublicShell>
      <div className="bg-white text-[#111A18] dark:bg-background dark:text-foreground">
        <section className="mx-auto w-full max-w-[1440px] space-y-10 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[276px_minmax(0,1fr)]">
            {/* Warm-Stone Left Filter & Category Sidebar (Desktop) */}
            <aside className="hidden lg:block lg:sticky lg:top-24">
              {renderFilterPanel("desktop")}
            </aside>

            {/* Right Course Matrix Column */}
            <div className="min-w-0 space-y-5">
              {/* Editorial Result Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3DFD4] pb-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1
                    className="information-first-hero m-0 font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#111A18] sm:text-3xl dark:text-[#F5F3EE]"
                    style={{ padding: 0 }}
                  >
                    {pickLocalized(locale, siteContent.pageHeaders.coursesTitle, uiText(locale, "learning.courseCatalog"))}
                  </h1>
                  <span className="rounded-full border border-[#E3DFD4] bg-[#FAF9F5] px-2.5 py-0.5 font-mono text-xs font-medium text-[#5B6A65] dark:border-slate-700 dark:bg-card dark:text-slate-300">
                    {formatCount(courses.length)}{" "}
                    {uiText(locale, courses.length === 1 ? "learning.course" : "learning.courses")}
                  </span>
                  {activeCategory ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full border border-[#E3DFD4] bg-[#F7F5EF] px-2.5 py-0.5 text-xs font-semibold text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-slate-700 dark:bg-slate-900 dark:text-teal-200"
                      href={buildCoursesHref({
                        q: searchTerm || undefined,
                        price: priceFilter !== "all" ? priceFilter : undefined,
                        level: levelFilter || undefined,
                      })}
                    >
                      <span>{localizedText(locale, activeCategory.name, activeCategory.nameBn)}</span>
                      <X className="size-3" />
                    </Link>
                  ) : null}
                  {searchTerm ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full border border-[#E3DFD4] bg-[#F7F5EF] px-2.5 py-0.5 text-xs font-medium text-[#3E4C47] transition hover:border-[#0C2E28] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      href={buildCoursesHref({
                        category: activeCategorySlug || undefined,
                        price: priceFilter !== "all" ? priceFilter : undefined,
                        level: levelFilter || undefined,
                      })}
                    >
                      <span>&ldquo;{searchTerm}&rdquo;</span>
                      <X className="size-3" />
                    </Link>
                  ) : null}
                  {priceFilter !== "all" ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50/70 px-2.5 py-0.5 text-xs font-semibold text-[#0F766E] transition hover:border-[#0D9488] dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300"
                      href={buildCoursesHref({
                        category: activeCategorySlug || undefined,
                        q: searchTerm || undefined,
                        level: levelFilter || undefined,
                      })}
                    >
                      <span>
                        {priceFilter === "free"
                          ? isBn ? "ফ্রি কোর্স" : "Free"
                          : isBn ? "পেইড কোর্স" : "Paid"}
                      </span>
                      <X className="size-3" />
                    </Link>
                  ) : null}
                  {levelFilter ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full border border-[#E3DFD4] bg-[#F7F5EF] px-2.5 py-0.5 text-xs font-semibold text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-slate-700 dark:bg-slate-900 dark:text-teal-200"
                      href={buildCoursesHref({
                        category: activeCategorySlug || undefined,
                        q: searchTerm || undefined,
                        price: priceFilter !== "all" ? priceFilter : undefined,
                      })}
                    >
                      <span>{courseLevelLabel(locale, levelFilter)}</span>
                      <X className="size-3" />
                    </Link>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <MobileFilterDrawer
                    activeCount={activeFilterCount}
                    closeLabel={isBn ? "ফিল্টার বন্ধ করুন" : "Close filters"}
                    resetHref="/courses"
                    resetLabel={isBn ? "রিসেট" : "Reset"}
                    resultLabel={
                      isBn
                        ? `${formatCount(courses.length)}টি কোর্স দেখুন`
                        : `Show ${formatCount(courses.length)} ${courses.length === 1 ? "course" : "courses"}`
                    }
                    title={isBn ? "ফিল্টার ও বিভাগ" : "Filters & Categories"}
                    triggerLabel={isBn ? "ফিল্টার" : "Filters"}
                  >
                    {renderFilterPanel("mobile")}
                  </MobileFilterDrawer>
                  <Link
                    className="group inline-flex items-center gap-1 border-b border-[#0C2E28]/35 pb-0.5 text-xs font-semibold !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
                    href="/verify-certificate"
                  >
                    <span>{isBn ? "সার্টিফিকেট যাচাই" : "Verify certificate"}</span>
                  </Link>
                  <Link
                    className="group inline-flex items-center gap-1.5 border-b border-[#0C2E28]/35 pb-0.5 text-xs font-semibold !text-[#0C2E28] transition hover:border-[#0C2E28] dark:border-teal-400/50 dark:!text-teal-200"
                    href="/dashboard/learning/courses"
                  >
                    <span>{uiText(locale, "learning.myLearning")}</span>
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>

              {/* Unified Hairline Course Matrix */}
              {courses.length ? (
                <div className="commerce-product-grid learning-store-grid" id="course-catalog">
                  {courses.map((course, idx) => (
                    <CourseCard course={course} index={idx} key={course.id} locale={locale} />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D7D2C5] bg-[#FAF9F5] px-6 py-16 text-center dark:border-slate-700 dark:bg-card">
                  <span className="mb-3 inline-flex size-12 items-center justify-center rounded-xl border border-[#E3DFD4] bg-white text-[#0D9488] dark:border-slate-700 dark:bg-slate-900">
                    <BookOpen className="size-6" />
                  </span>
                  <h2 className="text-lg font-semibold text-[#111A18] dark:text-white">
                    {uiText(locale, "learning.noCourses")}
                  </h2>
                  <p className="mt-1 max-w-md text-sm text-[#5B6A65] dark:text-slate-400">
                    {uiText(locale, "learning.tryAnother")}
                  </p>
                  <Link
                    className="mt-5 inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-5 text-xs font-semibold !text-white transition hover:opacity-95"
                    href="/courses"
                    style={{ color: "#ffffff", backgroundColor: "#0D9488" }}
                  >
                    <RotateCcw className="size-3.5" />
                    <span>{uiText(locale, "commerce.resetFilters")}</span>
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Unified Architectural 3-Column Learning Trust Strip */}
          <div className="grid grid-cols-1 divide-y divide-[#E3DFD4] overflow-hidden rounded-xl border border-[#E3DFD4] bg-[#FAF9F5] md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-card">
            {[
              {
                num: "01",
                Icon: PlayCircle,
                titleEn: "Free Previews Before Enrolling",
                titleBn: "ভর্তির আগেই ফ্রি প্রিভিউ",
                descEn: "Watch selected preview lessons directly before purchasing or enrolling.",
                descBn: "কেনার বা ভর্তির আগেই নির্বাচিত পাঠের ফ্রি প্রিভিউ দেখুন।",
              },
              {
                num: "02",
                Icon: ClipboardCheck,
                titleEn: "Structured Modules & Quizzes",
                titleBn: "গোছানো মডিউল ও কুইজ",
                descEn: "Step-by-step video lessons, quizzes, and practical health assignments.",
                descBn: "ধাপে ধাপে ভিডিও পাঠ, কুইজ এবং ব্যবহারিক অ্যাসাইনমেন্ট।",
              },
              {
                num: "03",
                Icon: Award,
                titleEn: "Verifiable HLC Certificates",
                titleBn: "যাচাইযোগ্য HLC সার্টিফিকেট",
                descEn: "Earn an official certificate with a public verification key upon completion.",
                descBn: "কোর্স সম্পন্ন করে পাবলিক কী-সহ অফিসিয়াল সার্টিফিকেট অর্জন করুন।",
                href: "/verify-certificate",
                linkLabel: isBn ? "যাচাই করুন" : "Verify key",
              },
            ].map((item) => {
              const TrustIcon = item.Icon;
              return (
                <div className="flex flex-col justify-between gap-4 p-6" key={item.num}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-[#7A8782]">
                      {item.num}
                    </span>
                    <TrustIcon className="size-4 text-[#0D9488]" strokeWidth={1.7} />
                  </div>
                  <div>
                    <strong className="block text-[15px] font-semibold text-[#111A18] dark:text-white">
                      {isBn ? item.titleBn : item.titleEn}
                    </strong>
                    <p className="mt-1 text-xs leading-relaxed text-[#5B6A65] dark:text-slate-400">
                      {isBn ? item.descBn : item.descEn}
                    </p>
                    {item.href ? (
                      <Link
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0C2E28] transition hover:text-[#0D9488] dark:text-teal-300"
                        href={item.href}
                      >
                        <span>{item.linkLabel}</span>
                        <ArrowRight className="size-3" />
                      </Link>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
