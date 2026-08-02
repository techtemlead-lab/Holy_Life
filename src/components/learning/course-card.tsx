import Link from "next/link";

export function CourseCard({ course }: { course: { slug: string; title: string; shortDescription: string | null; thumbnailUrl: string | null; level: string; price: unknown; currency: string; category: { name: string }; instructor: { name: string } | null; modules: Array<{ lessons: Array<{ id: string; durationMinutes: number }> }>; reviews: Array<{ rating: number }>; _count: { enrollments: number } } }) {
  const lessons = course.modules.reduce((sum, module) => sum + module.lessons.length, 0);
  const minutes = course.modules.reduce((sum, module) => sum + module.lessons.reduce((inner, lesson) => inner + lesson.durationMinutes, 0), 0);
  const rating = course.reviews.length ? (course.reviews.reduce((sum, review) => sum + review.rating, 0) / course.reviews.length).toFixed(1) : "New";
  return <article className="learning-course-card">
    <Link className="learning-course-cover" href={`/courses/${course.slug}`} style={course.thumbnailUrl ? { backgroundImage: `url(${course.thumbnailUrl})` } : undefined}><span>{course.category.name}</span></Link>
    <div className="learning-course-body"><div className="learning-course-meta"><span>{course.level.replaceAll("_", " ")}</span><span>{rating} ★</span></div><h2><Link href={`/courses/${course.slug}`}>{course.title}</Link></h2><p>{course.shortDescription ?? "Structured lessons with progress tracking."}</p><div className="learning-course-stats"><span>{lessons} lessons</span><span>{Math.max(1, Math.round(minutes / 60))}h</span><span>{course._count.enrollments} learners</span></div><div className="learning-course-footer"><span>{course.instructor?.name ?? "Holy Life Academy"}</span><strong>{Number(course.price) === 0 ? "Free" : `${course.currency} ${Number(course.price).toLocaleString("en-BD")}`}</strong></div></div>
  </article>;
}
