import { notFound } from "next/navigation";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/commerce/money";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const session = await requirePermission("learning.courses.course.edit", "/admin/learning/courses");
  const canViewFinance = hasPermission(session.user, "system.finance.payment.view");
  const { courseId } = await params;
  const query = await searchParams;
  const [course, categories, instructors] = await Promise.all([
    db.course.findUnique({
      where: { id: courseId },
      include: {
        category: true,
        instructor: true,
        modules: { select: { id: true, _count: { select: { lessons: true } } } },
        _count: { select: { enrollments: true, reviews: true } },
      },
    }),
    db.courseCategory.findMany({ where: { isActive: true }, orderBy: [{ displayOrder: "asc" }, { name: "asc" }] }),
    db.instructorProfile.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);
  if (!course) notFound();

  const lessonCount = course.modules.reduce((sum, module) => sum + module._count.lessons, 0);
  const enrollmentIds = canViewFinance ? await db.courseEnrollment.findMany({ where: { courseId: course.id }, select: { id: true } }) : [];
  const financeAccounts = canViewFinance && enrollmentIds.length ? await db.paymentAccount.findMany({ where: { domain: "LEARNING", referenceType: "CourseEnrollment", referenceId: { in: enrollmentIds.map((item) => item.id) } }, select: { amountDue: true, paidAmount: true, refundedAmount: true, status: true } }) : [];
  const financeSummary = financeAccounts.reduce((summary, account) => { const due = Number(account.amountDue); const paid = Number(account.paidAmount); const refunded = Number(account.refundedAmount); summary.due += due; summary.paid += paid; summary.refunded += refunded; summary.outstanding += Math.max(0, due - Math.max(0, paid - refunded)); if (account.status === "PENDING_VERIFICATION") summary.pending += 1; return summary; }, { due: 0, paid: 0, refunded: 0, outstanding: 0, pending: 0 });

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="Learning"
        title={course.title}
        description={`${course.category.name} · ${course._count.enrollments} learners`}
        actions={<StatusBadge tone={course.status === "PUBLISHED" ? "success" : "warning"}>{course.status}</StatusBadge>}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <SectionCard
        title="Course details & commercial settings"
        description="Edit the course record here. Category and instructor records have their own management sections."
      >
        <form action={`/api/admin/learning/courses/${course.id}`} className="panel-form" encType="multipart/form-data" method="post">
          <input name="intent" type="hidden" value="details" />
          <div className="form-grid two">
            <label>Title (English)<input defaultValue={course.title} maxLength={160} name="title" required /></label>
            <label>শিরোনাম (বাংলা)<input defaultValue={course.titleBn ?? ""} maxLength={160} name="titleBn" /></label>
            <label>Slug<input defaultValue={course.slug} maxLength={120} name="slug" required /></label>
            <label>Category<select defaultValue={course.categoryId} name="categoryId" required>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}{item.nameBn ? ` / ${item.nameBn}` : ""}</option>)}</select></label>
            <label>Instructor<select defaultValue={course.instructorId ?? ""} name="instructorId"><option value="">Holy Life Academy</option>{instructors.map((item) => <option key={item.id} value={item.id}>{item.name}{item.nameBn ? ` / ${item.nameBn}` : ""}</option>)}</select></label>
            <label>Level<select defaultValue={course.level} name="level"><option value="BEGINNER">Beginner</option><option value="INTERMEDIATE">Intermediate</option><option value="ADVANCED">Advanced</option><option value="ALL_LEVELS">All levels</option></select></label>
            <label className="span-2">Short description (English)<textarea defaultValue={course.shortDescription ?? ""} maxLength={500} name="shortDescription" rows={2} /></label>
            <label className="span-2">সংক্ষিপ্ত বিবরণ (বাংলা)<textarea defaultValue={course.shortDescriptionBn ?? ""} maxLength={500} name="shortDescriptionBn" rows={2} /></label>
            <label className="span-2">Description (English)<textarea defaultValue={course.description ?? ""} maxLength={10000} name="description" rows={5} /></label>
            <label className="span-2">বিস্তারিত বিবরণ (বাংলা)<textarea defaultValue={course.descriptionBn ?? ""} maxLength={10000} name="descriptionBn" rows={5} /></label>
            <label className="span-2">Replacement thumbnail URL<input maxLength={2000} name="thumbnailUrl" placeholder="https://..." type="text" /><small>Leave blank to keep the current thumbnail.</small></label>
            <label className="span-2">Upload replacement thumbnail<input accept="image/jpeg,image/png,image/webp" name="thumbnailFile" type="file" /><small>JPG, PNG or WEBP · Max 5 MB · Use URL or upload, not both.</small></label>
            {course.thumbnailUrl ? <label className="form-check span-2"><input name="removeThumbnail" type="checkbox" /><span><strong>Remove current thumbnail</strong><small>{course.thumbnailUrl}</small></span></label> : null}
            <label className="span-2">Trailer / intro URL<input defaultValue={course.trailerUrl ?? ""} maxLength={1000} name="trailerUrl" type="url" /></label>
            <label>Teaching language<input defaultValue={course.language} maxLength={60} name="language" /></label>
            <label>Estimated minutes<input defaultValue={course.estimatedMinutes} min="0" name="estimatedMinutes" type="number" /></label>
            <label>Price (BDT)<input defaultValue={Number(course.price)} min="0" name="price" step="0.01" type="number" /></label>
            <label>Compare-at price (BDT)<input defaultValue={course.compareAtPrice ? Number(course.compareAtPrice) : ""} min="0" name="compareAtPrice" step="0.01" type="number" /></label>
            <label className="span-2">Learning outcomes (English)<textarea defaultValue={course.learningOutcomes.join("\n")} maxLength={3000} name="learningOutcomes" rows={5} /></label>
            <label className="span-2">শেখার ফলাফল (বাংলা)<textarea defaultValue={course.learningOutcomesBn.join("\n")} maxLength={3000} name="learningOutcomesBn" rows={5} /></label>
            <label className="span-2">Requirements (English)<textarea defaultValue={course.requirements.join("\n")} maxLength={3000} name="requirements" rows={4} /></label>
            <label className="span-2">প্রয়োজনীয় প্রস্তুতি (বাংলা)<textarea defaultValue={course.requirementsBn.join("\n")} maxLength={3000} name="requirementsBn" rows={4} /></label>
            <label>Featured<select defaultValue={course.isFeatured ? "true" : "false"} name="isFeatured"><option value="true">Yes</option><option value="false">No</option></select></label>
            <label>Self enrollment<select defaultValue={course.allowSelfEnrollment ? "true" : "false"} name="allowSelfEnrollment"><option value="true">Allowed</option><option value="false">Disabled</option></select></label>
            <label>Certificate<select defaultValue={course.certificateEnabled ? "true" : "false"} name="certificateEnabled"><option value="true">Enabled</option><option value="false">Disabled</option></select></label>
          </div>
          <button className="ui-button ui-button-primary" type="submit">Save course details</button>
        </form>
      </SectionCard>

      {canViewFinance ? <SectionCard title="Course payment control" description="This course uses the shared audited finance ledger. Filter payment accounts, online gateway attempts, and transactions to this course without mixing other learning products.">
        <div className="finance-balance-grid"><div><span>Amount due</span><strong>{formatMoney(financeSummary.due, course.currency)}</strong></div><div><span>Verified paid</span><strong>{formatMoney(financeSummary.paid, course.currency)}</strong></div><div><span>Refunded</span><strong>{formatMoney(financeSummary.refunded, course.currency)}</strong></div><div><span>Outstanding</span><strong>{formatMoney(financeSummary.outstanding, course.currency)}</strong></div></div>
        <div className="page-header-actions learning-course-workspace-actions"><ButtonLink href={`/admin/learning/payments/manual?courseId=${course.id}`} variant="secondary">Manual payments</ButtonLink><ButtonLink href={`/admin/learning/payments/online?courseId=${course.id}`} variant="secondary">Online payments</ButtonLink><ButtonLink href={`/admin/learning/payments/transactions?courseId=${course.id}`} variant="secondary">Transactions</ButtonLink><ButtonLink href={`/admin/learning/enrollments?courseId=${course.id}`} variant="secondary">Students</ButtonLink></div>
        <p>{financeSummary.pending} payment submission(s) currently await verification.</p>
      </SectionCard> : null}

      <div className="admin-two-column learning-course-workspace-links">
        <SectionCard title="Curriculum workspace" description={`${course.modules.length} module(s) · ${lessonCount} lesson(s)`}>
          <p>Lesson metadata and lesson content now live in separate management sections.</p>
          <div className="page-header-actions learning-course-workspace-actions">
            <ButtonLink href={`/admin/learning/courses/lessons?courseId=${course.id}`} variant="secondary">Manage lessons</ButtonLink>
            <ButtonLink href={`/admin/learning/courses/content?courseId=${course.id}`} variant="secondary">Manage content</ButtonLink>
            <ButtonLink href={`/admin/learning/assignments?courseId=${course.id}`} variant="secondary">Manage assignments</ButtonLink>
          </div>
        </SectionCard>

        <SectionCard title="Publishing" description="Archive rather than hard-delete a course so enrollment and certificate history remains intact.">
          <form action={`/api/admin/learning/courses/${course.id}`} className="panel-form" method="post">
            <input name="intent" type="hidden" value="status" />
            <label>Status<select defaultValue={course.status} name="status"><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="UNPUBLISHED">Unpublished</option><option value="ARCHIVED">Archived</option></select></label>
            <button className="ui-button ui-button-primary" type="submit">Update status</button>
          </form>
          <p>Instructor: {course.instructor?.name ?? "Holy Life Academy"}</p>
          <p>Reviews: {course._count.reviews}</p>
        </SectionCard>
      </div>
    </div>
  );
}
