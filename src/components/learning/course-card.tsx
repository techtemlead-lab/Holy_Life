import Link from "next/link";
import { intlLocale, type Locale } from "@/lib/i18n/config";
import { uiText } from "@/lib/i18n/dictionary";

export function CourseCard({ course, locale = "en", featured = false }: { course: { slug: string; title: string; shortDescription: string | null; thumbnailUrl: string | null; level: string; price: unknown; currency: string; category: { name: string }; instructor: { name: string } | null; modules: Array<{ lessons: Array<{ id: string; durationMinutes: number }> }>; reviews: Array<{ rating: number }>; _count: { enrollments: number } }; locale?: Locale; featured?: boolean }) {
  const numberLocale = intlLocale(locale);
  const lessons = course.modules.reduce((sum, module) => sum + module.lessons.length, 0);
  const minutes = course.modules.reduce((sum, module) => sum + module.lessons.reduce((inner, lesson) => inner + lesson.durationMinutes, 0), 0);
  const rating = course.reviews.length ? (course.reviews.reduce((sum, review) => sum + review.rating, 0) / course.reviews.length).toFixed(1) : uiText(locale, "learning.new");
  return <article className={`learning-course-card ${featured ? "is-featured" : ""}`}>
    <Link className="learning-course-cover" href={`/courses/${course.slug}`} style={course.thumbnailUrl ? { backgroundImage: `url(${course.thumbnailUrl})` } : undefined}><span>{course.category.name}</span></Link>
    <div className="learning-course-body"><div className="learning-course-meta"><span>{course.level.replaceAll("_", " ")}</span><span>{rating} ★</span></div><h2><Link href={`/courses/${course.slug}`}>{course.title}</Link></h2><p>{course.shortDescription ?? uiText(locale, "learning.defaultDescription")}</p><div className="learning-course-stats"><span>{new Intl.NumberFormat(numberLocale).format(lessons)} {uiText(locale, "learning.lessons")}</span><span>{new Intl.NumberFormat(numberLocale).format(Math.max(1, Math.round(minutes / 60)))}h</span><span>{new Intl.NumberFormat(numberLocale).format(course._count.enrollments)} {uiText(locale, "learning.learners")}</span></div><div className="learning-course-footer"><span>{course.instructor?.name ?? "Holy Life Academy"}</span><strong>{Number(course.price) === 0 ? uiText(locale, "learning.free") : `${course.currency} ${Number(course.price).toLocaleString(numberLocale)}`}</strong></div></div>
  </article>;
}
