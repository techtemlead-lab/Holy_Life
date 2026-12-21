/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { intlLocale, type Locale } from "@/lib/i18n/config";
import { uiText } from "@/lib/i18n/dictionary";
import { courseLevelLabel, localizedText } from "@/lib/i18n/content";

export function CourseCard({
  course,
  locale = "en",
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
}) {
  const numberLocale = intlLocale(locale);
  const lessons = course.modules.reduce((sum, module) => sum + module.lessons.length, 0);
  const minutes = course.modules.reduce(
    (sum, module) => sum + module.lessons.reduce((inner, lesson) => inner + lesson.durationMinutes, 0),
    0,
  );
  const hours = Math.max(1, Math.round(minutes / 60));
  const average = course.reviews.length
    ? course.reviews.reduce((sum, review) => sum + review.rating, 0) / course.reviews.length
    : 0;
  const title = localizedText(locale, course.title, course.titleBn);
  const categoryName = localizedText(locale, course.category.name, course.category.nameBn);
  const instructorName = course.instructor
    ? localizedText(locale, course.instructor.name, course.instructor.nameBn)
    : "Holy Life Academy";
  const price = Number(course.price);
  const compareAt = course.compareAtPrice == null ? null : Number(course.compareAtPrice);
  const hasDiscount = price > 0 && compareAt != null && compareAt > price;
  const discountPercent = hasDiscount && compareAt ? Math.round((1 - price / compareAt) * 100) : 0;

  return (
    <article className="commerce-product-card learning-store-card">
      <Link
        className="commerce-product-media learning-store-media"
        href={`/courses/${course.slug}`}
        aria-label={title}
      >
        {course.thumbnailUrl ? (
          <img alt={title} decoding="async" loading="eager" src={course.thumbnailUrl} />
        ) : (
          <span>HL</span>
        )}
        {discountPercent > 0 ? <em>{discountPercent}% off</em> : null}
      </Link>

      <div className="commerce-product-copy learning-store-copy">
        <span className="commerce-kicker">
          {categoryName} · {instructorName}
        </span>

        <h2><Link href={`/courses/${course.slug}`}>{title}</Link></h2>

        <div className="learning-store-facts learning-course-stats" aria-label="Course details">
          <span>{courseLevelLabel(locale, course.level)}</span>
          <span>{new Intl.NumberFormat(numberLocale).format(lessons)} {uiText(locale, "learning.lessons")}</span>
          <span>{new Intl.NumberFormat(numberLocale).format(hours)}h</span>
        </div>

        <div className="commerce-rating" aria-label={average ? `${average.toFixed(1)} out of 5` : uiText(locale, "learning.new")}>
          {average
            ? `★ ${average.toFixed(1)} (${new Intl.NumberFormat(numberLocale).format(course.reviews.length)})`
            : uiText(locale, "learning.new")}
          {course._count.enrollments >= 10 ? (
            <span className="learning-store-learners">
              {new Intl.NumberFormat(numberLocale).format(course._count.enrollments)}{" "}
              {locale === "bn"
                ? uiText(locale, "learning.learners")
                : course._count.enrollments === 1
                  ? "learner"
                  : uiText(locale, "learning.learners")}
            </span>
          ) : null}
        </div>

        <div className="commerce-price-row learning-store-price learning-course-footer">
          <strong>
            {price === 0
              ? uiText(locale, "learning.free")
              : `${course.currency} ${price.toLocaleString(numberLocale)}`}
          </strong>
          {hasDiscount && compareAt != null ? <del>{course.currency} {compareAt.toLocaleString(numberLocale)}</del> : null}
        </div>

        <Link className="public-primary-button learning-store-buy" href={`/courses/${course.slug}`}>
          {price > 0 ? uiText(locale, "learning.buyCourse") : uiText(locale, "learning.enrollNow")}
        </Link>
      </div>
    </article>
  );
}
