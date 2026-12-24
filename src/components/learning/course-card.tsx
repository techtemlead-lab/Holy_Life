/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/commerce/money";
import { intlLocale, type Locale } from "@/lib/i18n/config";
import { courseLevelLabel, localizedText } from "@/lib/i18n/content";
import { uiText } from "@/lib/i18n/dictionary";

function formatCourseDuration(minutes: number, numberLocale: string, isBn: boolean): string | null {
  if (minutes <= 0) return null;
  const format = (value: number) => new Intl.NumberFormat(numberLocale).format(value);
  if (minutes < 60) {
    return isBn ? `${format(minutes)} মি.` : `${format(minutes)} min`;
  }
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) {
    return isBn ? `${format(hours)} ঘণ্টা` : `${format(hours)}h`;
  }
  return isBn ? `${format(hours)} ঘণ্টা ${format(rem)} মি.` : `${format(hours)}h ${format(rem)}m`;
}

export function CourseCard({
  course,
  locale = "en",
  index,
}: {
  course: {
    slug: string;
    title: string;
    titleBn: string | null;
    shortDescription: string | null;
    shortDescriptionBn: string | null;
    thumbnailUrl: string | null;
    level: string;
    price: unknown;
    compareAtPrice?: unknown | null;
    currency: string;
    category: { name: string; nameBn: string | null };
    instructor: { name: string; nameBn: string | null } | null;
    modules: Array<{ lessons: Array<{ id: string; durationMinutes: number }> }>;
    reviews: Array<{ rating: number }>;
    _count: { enrollments: number };
  };
  locale?: Locale;
  index?: number;
}) {
  const isBn = locale === "bn";
  const numberLocale = intlLocale(locale);
  const formatCount = (value: number) => new Intl.NumberFormat(numberLocale).format(value);
  const lessons = course.modules.reduce((sum, module) => sum + module.lessons.length, 0);
  const minutes = course.modules.reduce(
    (sum, module) => sum + module.lessons.reduce((inner, lesson) => inner + lesson.durationMinutes, 0),
    0,
  );
  const durationLabel = formatCourseDuration(minutes, numberLocale, isBn);
  const average = course.reviews.length
    ? course.reviews.reduce((sum, review) => sum + review.rating, 0) / course.reviews.length
    : 0;
  const title = localizedText(locale, course.title, course.titleBn);
  const categoryName = localizedText(locale, course.category.name, course.category.nameBn);
  const instructorName = course.instructor
    ? localizedText(locale, course.instructor.name, course.instructor.nameBn)
    : isBn
      ? "হলি লাইফ একাডেমি"
      : "Holy Life Academy";
  const price = Number(course.price);
  const compareAt = course.compareAtPrice == null ? null : Number(course.compareAtPrice);
  const hasDiscount = price > 0 && compareAt != null && compareAt > price;
  const discountPercent = hasDiscount && compareAt ? Math.round((1 - price / compareAt) * 100) : 0;
  const currency = course.currency || "BDT";
  const num = index !== undefined ? String(index + 1).padStart(2, "0") : null;

  return (
    <article className="group flex h-full flex-col justify-between rounded-[22px] border border-[#E5E1D6] bg-white p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0D9488]/40 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div>
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex min-w-0 items-center gap-2">
            {num ? (
              <span className="font-mono font-semibold text-[#7A8782] dark:text-slate-400">
                {num}
              </span>
            ) : (
              <span className="truncate font-semibold uppercase tracking-[0.1em] text-[#0D9488]">
                {categoryName}
              </span>
            )}
            {price === 0 ? (
              <Badge
                className="h-5 shrink-0 rounded-full border-emerald-200 bg-emerald-50/90 px-2 text-[10px] font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                variant="outline"
              >
                {uiText(locale, "learning.free")}
              </Badge>
            ) : discountPercent > 0 ? (
              <Badge
                className="h-5 shrink-0 rounded-full border-teal-200 bg-teal-50/80 px-2 font-mono text-[10px] font-medium text-[#0F766E] dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300"
                variant="outline"
              >
                -{formatCount(discountPercent)}%
              </Badge>
            ) : null}
          </div>
          <Link aria-label={title} className="shrink-0" href={`/courses/${course.slug}`}>
            <ArrowUpRight className="size-4 text-[#0C2E28]/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0D9488] dark:text-slate-400" />
          </Link>
        </div>

        <Link
          aria-label={title}
          className="mt-4 block aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#ECE8DE] bg-[#F6F4EF] dark:border-slate-800 dark:bg-slate-800/60"
          href={`/courses/${course.slug}`}
        >
          {course.thumbnailUrl ? (
            <img
              alt={title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              decoding="async"
              loading="eager"
              src={course.thumbnailUrl}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400">
              <BookOpen className="size-7 text-[#0D9488]" />
              <span className="text-[11px] font-medium">{categoryName}</span>
            </div>
          )}
        </Link>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="truncate font-medium text-[#5B6A65] dark:text-slate-400">
              {categoryName}
            </span>
            <span
              aria-label={average ? `${average.toFixed(1)} out of 5` : uiText(locale, "learning.new")}
              className="shrink-0 font-medium text-[#7A8782] dark:text-slate-400"
            >
              {average
                ? `★ ${average.toFixed(1)} (${formatCount(course.reviews.length)})`
                : uiText(locale, "learning.new")}
            </span>
          </div>

          <h2 className="mt-1.5 line-clamp-2 min-h-[2.65rem] text-[17px] font-semibold leading-snug tracking-tight text-[#111A18] dark:text-white">
            <Link className="transition-colors hover:text-[#0D9488]" href={`/courses/${course.slug}`}>
              {title}
            </Link>
          </h2>

          <div className="mt-1.5 truncate text-xs text-[#5B6A65] dark:text-slate-400">
            {instructorName}
          </div>

          <div
            aria-label="Course details"
            className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-[#5B6A65] dark:text-slate-400"
          >
            <span>{courseLevelLabel(locale, course.level)}</span>
            <span aria-hidden="true" className="text-[#C7C2B6]">·</span>
            <span>
              {formatCount(lessons)} {uiText(locale, "learning.lessons")}
            </span>
            {durationLabel ? (
              <>
                <span aria-hidden="true" className="text-[#C7C2B6]">·</span>
                <span>{durationLabel}</span>
              </>
            ) : null}
            {course._count.enrollments >= 10 ? (
              <>
                <span aria-hidden="true" className="text-[#C7C2B6]">·</span>
                <span>
                  {formatCount(course._count.enrollments)}{" "}
                  {isBn
                    ? uiText(locale, "learning.learners")
                    : course._count.enrollments === 1
                      ? "learner"
                      : uiText(locale, "learning.learners")}
                </span>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2.5 border-t border-[#ECE8DE] pt-3 dark:border-slate-800">
        <div className="flex flex-wrap items-baseline gap-2">
          <strong className="text-[15px] font-bold tabular-nums text-[#111A18] dark:text-white">
            {price === 0
              ? uiText(locale, "learning.free")
              : formatMoney(String(price), currency, numberLocale)}
          </strong>
          {hasDiscount && compareAt != null ? (
            <del className="text-xs tabular-nums text-[#7A8782]">
              {formatMoney(String(compareAt), currency, numberLocale)}
            </del>
          ) : null}
        </div>

        <Link
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0E5849] px-3.5 py-1.5 text-xs font-semibold !text-white transition hover:bg-[#0B463A]"
          href={`/courses/${course.slug}`}
        >
          <span>
            {price > 0 ? uiText(locale, "learning.buyCourse") : uiText(locale, "learning.enrollNow")}
          </span>
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}
