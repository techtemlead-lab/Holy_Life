import { PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { listAccessibleCourseIdsForUser } from "@/lib/learning/access";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireAuthenticatedSession("/dashboard/learning/resources");
  const accessibleCourseIds = await listAccessibleCourseIdsForUser(session.user.id);
  const resources = accessibleCourseIds.length
    ? await db.courseResource.findMany({
        where: { lesson: { module: { courseId: { in: accessibleCourseIds } } } },
        include: { lesson: { include: { module: { include: { course: true } } } } },
        orderBy: { position: "asc" },
      })
    : [];

  return <div className="dashboard-page"><PageHeader eyebrow="Learning" title="Resources" description="Downloadable materials from your enrolled courses. Paid course resources unlock after verified payment." /><SectionCard title="Course resources"><div className="compact-list">{resources.map((item) => <a href={item.url} key={item.id} target="_blank" rel="noreferrer"><strong>{item.title}</strong><span>{item.lesson.module.course.title} · {item.lesson.title}</span></a>)}</div></SectionCard></div>;
}
