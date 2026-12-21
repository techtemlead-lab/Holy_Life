import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Save, Trash2 } from "lucide-react";
import { ModuleMcqBuilder, ModuleMcqQuestionList } from "@/components/learning/module-mcq-builder";
import { PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { getLocale } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ quizId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  await requirePermission("learning.assessments.quiz.manage", "/admin/learning/assessments");
  const [{ quizId }, query, locale] = await Promise.all([params, searchParams, getLocale()]);
  const isBn = locale === "bn";

  const quiz = await db.quiz.findUnique({
    where: { id: quizId },
    include: {
      course: true,
      module: { select: { id: true, title: true } },
      questions: {
        include: { options: { orderBy: { position: "asc" } } },
        orderBy: { position: "asc" },
      },
      _count: { select: { attempts: true } },
    },
  });
  if (!quiz) notFound();

  const returnTo = `/admin/learning/assessments/${quiz.id}`;

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={quiz.status === "PUBLISHED" ? "success" : "warning"}>
              {quiz.status}
            </StatusBadge>
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-secondary"
              href={`/admin/learning/courses/content?courseId=${quiz.courseId}${quiz.moduleId ? `&moduleId=${quiz.moduleId}` : ""}&quizId=${quiz.id}&panel=quiz`}
            >
              <ExternalLink className="size-3.5" />
              <span>{isBn ? "কনটেন্ট স্টুডিওতে খুলুন" : "Open in Content Studio"}</span>
            </Link>
          </div>
        }
        breadcrumbs={[
          { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
          { label: isBn ? "অ্যাসেসমেন্ট" : "Assessments", href: "/admin/learning/assessments" },
          { label: quiz.title },
        ]}
        description={`${quiz.course.title}${quiz.module ? ` · ${quiz.module.title}` : ""} · Pass ${quiz.passingScore}% · ${quiz._count.attempts} attempt(s)`}
        eyebrow={isBn ? "লার্নিং অ্যাসেসমেন্ট" : "Learning assessment"}
        title={quiz.title}
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <SectionCard
            description={
              isBn
                ? "প্রশ্ন লিখুন, ২ থেকে ৮টি অপশন যোগ করুন এবং সঠিক উত্তর নির্বাচন করুন।"
                : "Write your question, add 2 to 8 answer options, and select the correct answer."
            }
            title={isBn ? "নতুন MCQ প্রশ্ন যোগ করুন" : "Add multiple-choice question"}
          >
            <ModuleMcqBuilder isBn={isBn} quizId={quiz.id} returnTo={returnTo} />
          </SectionCard>

          <SectionCard
            description={
              isBn
                ? "যেকোনো প্রশ্ন, অপশন বা সঠিক উত্তর পরিবর্তন করতে ‘সম্পাদনা’ বাটনে ক্লিক করুন।"
                : `${quiz.questions.length} question${quiz.questions.length === 1 ? "" : "s"} · Click Edit to update text, options, or the correct answer.`
            }
            title={isBn ? "প্রশ্নসমূহ" : "Questions"}
          >
            <ModuleMcqQuestionList
              isBn={isBn}
              questions={quiz.questions}
              quizId={quiz.id}
              returnTo={returnTo}
            />
          </SectionCard>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <SectionCard title={isBn ? "প্রকাশনা ও সেটিংস" : "Publish & settings"}>
            <form
              action={`/api/admin/learning/quizzes/${quiz.id}/status`}
              className="panel-form space-y-4"
              method="post"
            >
              <input name="returnTo" type="hidden" value={returnTo} />
              <label>
                <span>{isBn ? "শিরোনাম" : "Title"}</span>
                <input defaultValue={quiz.title} maxLength={160} name="title" required />
              </label>
              <label>
                <span>{isBn ? "পাস নম্বর (%)" : "Passing score (%)"}</span>
                <input
                  defaultValue={quiz.passingScore}
                  max={100}
                  min={0}
                  name="passingScore"
                  type="number"
                />
              </label>
              <label>
                <span>{isBn ? "সর্বোচ্চ চেষ্টা" : "Max attempts"}</span>
                <input
                  defaultValue={quiz.maxAttempts}
                  max={20}
                  min={1}
                  name="maxAttempts"
                  type="number"
                />
              </label>
              <label>
                <span>{isBn ? "অবস্থা" : "Status"}</span>
                <select defaultValue={quiz.status} name="status">
                  <option value="DRAFT">DRAFT</option>
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </label>
              <button
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold"
                style={TEAL_BUTTON_STYLE}
                type="submit"
              >
                <Save className="size-4" />
                <span>{isBn ? "আপডেট করুন" : "Update quiz"}</span>
              </button>
            </form>

            <form
              action={`/api/admin/learning/quizzes/${quiz.id}/status`}
              className="mt-4 border-t border-border pt-4"
              method="post"
            >
              <input name="intent" type="hidden" value="delete" />
              <input name="returnTo" type="hidden" value="/admin/learning/assessments" />
              <button
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                type="submit"
              >
                <Trash2 className="size-3.5" />
                <span>{isBn ? "অ্যাসাইনমেন্ট মুছুন" : "Delete quiz"}</span>
              </button>
            </form>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
