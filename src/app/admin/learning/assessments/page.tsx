import Link from "next/link";
import { ManagementModeTabs, ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; success?: string; q?: string; view?: string }> }) {
  await requirePermission("learning.assessments.quiz.manage", "/admin/learning/assessments");
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const [quizzes, courses] = await Promise.all([
    mode === "data" ? db.quiz.findMany({ where: q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { course: { title: { contains: q, mode: "insensitive" } } }] } : undefined, include: { course: true, _count: { select: { questions: true, attempts: true } } }, orderBy: { updatedAt: "desc" }, take: 200 }) : Promise.resolve([]),
    mode === "add" ? db.course.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { title: "asc" }, take: 200 }) : Promise.resolve([]),
  ]);

  return <div className="admin-page management-mode-stack">
    <PageHeader eyebrow="Learning" title="Assessments" />
    <ManagementModeTabs addLabel="Add assessment" baseHref="/admin/learning/assessments" dataLabel="Assessments" mode={mode} />
    {query.error ? <div className="form-alert error">{query.error}</div> : null}{query.success ? <div className="form-alert success">{query.success}</div> : null}
    {mode === "data" ? <SectionCard title="Quiz data"><ManagementSearch action="/admin/learning/assessments" placeholder="Search quiz or course" query={q} resultLabel={`${quizzes.length} shown`} /><div className="compact-list">{quizzes.map((quiz) => <div key={quiz.id}><strong><Link href={`/admin/learning/assessments/${quiz.id}`}>{quiz.title}</Link></strong><span>{quiz.course.title} · {quiz._count.questions} questions · {quiz._count.attempts} attempts</span><StatusBadge tone={quiz.status === "PUBLISHED" ? "success" : "warning"}>{quiz.status}</StatusBadge></div>)}{!quizzes.length ? <p>No quiz matches this search.</p> : null}</div></SectionCard> : <SectionCard title="Add quiz"><form action="/api/admin/learning/quizzes" className="inline-form" method="post"><select name="courseId" required><option value="">Course</option>{courses.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select><input name="title" placeholder="Quiz title" required /><input defaultValue="60" max="100" min="0" name="passingScore" type="number" /><button className="ui-button ui-button-primary" type="submit">Add quiz</button></form></SectionCard>}
  </div>;
}
