import { MemberStatStrip } from "@/components/dashboard/member-ui";
import { Card } from "@/components/ui/card";
import { ButtonLink, EmptyState, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { Icon } from "@/components/ui/icon";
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

  const uniqueCourses = new Set(resources.map((item) => item.lesson.module.course.id)).size;

  return (
    <div className="dashboard-page member-page-stack">
      <PageHeader
        actions={<ButtonLink href="/dashboard/learning/courses" icon="learning" variant="secondary">My courses</ButtonLink>}
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Learning" }, { label: "Resources" }]}
        description="Downloadable materials from your enrolled courses. Paid course resources unlock after verified payment."
        eyebrow="Learning"
        title="Resources"
      />
      <MemberStatStrip
        ariaLabel="Resources summary"
        items={[
          { label: "Unlocked resources", value: String(resources.length), helper: "Files & worksheets", icon: "file", tone: "learning" },
          { label: "Courses covered", value: String(uniqueCourses), helper: "Verified course access", icon: "book", tone: "neutral" },
        ]}
      />
      <SectionCard title="Course resources" description={`${resources.length} resource${resources.length === 1 ? "" : "s"} unlocked.`}>
        {resources.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {resources.map((item) => (
              <a className="group block focus:outline-none" href={item.url} key={item.id} rel="noreferrer" target="_blank">
                <Card className="flex items-center justify-between gap-3 p-4 transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-zinc-400 group-hover:shadow-sm dark:group-hover:border-zinc-600">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary text-foreground"
                      aria-hidden="true"
                    >
                      <Icon name="file" size={18} />
                    </span>
                    <div className="min-w-0">
                      <strong className="block truncate text-sm font-semibold text-foreground">{item.title}</strong>
                      <span className="block truncate text-xs text-muted-foreground">
                        {item.lesson.module.course.title} · {item.lesson.title}
                        {item.fileType ? ` · ${item.fileType}` : ""}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground">
                    <Icon name="arrow-right" size={16} />
                  </span>
                </Card>
              </a>
            ))}
          </div>
        ) : (
          <EmptyState
            action={<ButtonLink href="/courses" variant="secondary">Browse courses</ButtonLink>}
            description="Downloadable PDFs, checklists, and guides from your courses will appear here."
            icon="book"
            title="No resources available"
          />
        )}
      </SectionCard>
    </div>
  );
}
