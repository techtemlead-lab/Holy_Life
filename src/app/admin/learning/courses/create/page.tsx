import Link from "next/link";
import { ArrowLeft, GraduationCap, ImagePlus } from "lucide-react";
import { ThumbnailPreviewEnhancer } from "@/components/learning/course-media-inputs";
import { ManagementModeTabs, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { courseLevelLabel, localizedText } from "@/lib/i18n/content";
import { getLocale } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requirePermission("learning.courses.course.create", "/admin/learning/courses/create");
  const locale = await getLocale();
  const isBn = locale === "bn";
  const query = await searchParams;
  const [categories, instructors] = await Promise.all([
    db.courseCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
    db.instructorProfile.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="admin-page space-y-5">
      <PageHeader
        breadcrumbs={[
          { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
          { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
          { label: isBn ? "নতুন কোর্স" : "Create course" },
        ]}
        eyebrow={isBn ? "কোর্স স্টুডিও" : "Learning"}
        title={isBn ? "নতুন কোর্স তৈরি করুন" : "Create course"}
        description={
          isBn
            ? "থাম্বনেইল, মূল্য, বিবরণ ও এনরোলমেন্ট সেটিংস দিন — সংরক্ষণ করার পরই মডিউল ও ভিডিও যুক্ত করতে পারবেন।"
            : "Set your cover thumbnail, pricing, description, and enrollment settings — then add modules and videos on the next screen."
        }
        actions={
          <Link
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-secondary"
            href="/admin/learning/courses"
          >
            <ArrowLeft className="size-3.5" />
            <span>{isBn ? "কোর্স তালিকায় ফিরুন" : "Back to courses"}</span>
          </Link>
        }
      />

      <ManagementModeTabs
        addHref="/admin/learning/courses/create"
        addLabel={isBn ? "নতুন কোর্স" : "Add course"}
        baseHref="/admin/learning/courses"
        dataLabel={isBn ? "কোর্সসমূহ" : "Courses"}
        mode="add"
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}

      <form
        action="/api/admin/learning/courses"
        className="panel-form"
        encType="multipart/form-data"
        key={`course-create-${locale}`}
        method="post"
      >
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left 8 Columns: Core Details & Curriculum Copy */}
          <div className="space-y-5 lg:col-span-8">
            <SectionCard
              title={isBn ? "১. কোর্সের মৌলিক তথ্য" : "1. Course basics"}
              description={
                isBn
                  ? "বাংলা মোডে শুধু বাংলা তথ্য লিখুন। পরবর্তীতে EN বাটনে গিয়ে ইংরেজি তথ্য যোগ করা যাবে।"
                  : "Fill in English details here. Switch to BN anytime in the topbar to add Bangla copy."
              }
            >
              <div className="form-grid two">
                {isBn ? (
                  <label className="span-2">
                    কোর্সের শিরোনাম *
                    <input
                      maxLength={160}
                      name="titleBn"
                      placeholder="যেমন: ডায়াবেটিস নিয়ন্ত্রণ ও লাইফস্টাইল"
                      required
                    />
                  </label>
                ) : (
                  <label className="span-2">
                    Course title *
                    <input
                      maxLength={160}
                      name="title"
                      placeholder="e.g., Clinical Diabetes Management"
                      required
                    />
                  </label>
                )}

                <label>
                  {isBn ? "ইউআরএল স্লাগ (ঐচ্ছিক)" : "URL slug (optional)"}
                  <input
                    maxLength={120}
                    name="slug"
                    placeholder={isBn ? "স্বয়ংক্রিয়ভাবে তৈরি হবে" : "auto-generated-from-title"}
                  />
                </label>

                <label>
                  {isBn ? "ক্যাটাগরি *" : "Category *"}
                  <select name="categoryId" required>
                    <option value="">{isBn ? "ক্যাটাগরি নির্বাচন করুন" : "Select category"}</option>
                    {categories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {localizedText(locale, item.name, item.nameBn)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {isBn ? "প্রশিক্ষক" : "Instructor"}
                  <select name="instructorId">
                    <option value="">{isBn ? "হলি লাইফ একাডেমি" : "Holy Life Academy"}</option>
                    {instructors.map((item) => (
                      <option key={item.id} value={item.id}>
                        {localizedText(locale, item.name, item.nameBn)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  {isBn ? "কোর্সের স্তর" : "Level"}
                  <select defaultValue="ALL_LEVELS" name="level">
                    <option value="BEGINNER">{courseLevelLabel(locale, "BEGINNER")}</option>
                    <option value="INTERMEDIATE">{courseLevelLabel(locale, "INTERMEDIATE")}</option>
                    <option value="ADVANCED">{courseLevelLabel(locale, "ADVANCED")}</option>
                    <option value="ALL_LEVELS">{courseLevelLabel(locale, "ALL_LEVELS")}</option>
                  </select>
                </label>

                {isBn ? (
                  <>
                    <label className="span-2">
                      সংক্ষিপ্ত বিবরণ
                      <textarea
                        maxLength={500}
                        name="shortDescriptionBn"
                        placeholder="কোর্স কার্ডে দেখানো সংক্ষিপ্ত পরিচিতি"
                        rows={2}
                      />
                    </label>
                    <label className="span-2">
                      বিস্তারিত বিবরণ
                      <textarea
                        maxLength={10000}
                        name="descriptionBn"
                        placeholder="কোর্স সম্পর্কে বিস্তারিত লিখুন"
                        rows={5}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <label className="span-2">
                      Short description
                      <textarea
                        maxLength={500}
                        name="shortDescription"
                        placeholder="Brief summary displayed on the course catalog card"
                        rows={2}
                      />
                    </label>
                    <label className="span-2">
                      Full description
                      <textarea
                        maxLength={10000}
                        name="description"
                        placeholder="Describe what learners will learn and who should enroll"
                        rows={5}
                      />
                    </label>
                  </>
                )}
              </div>
            </SectionCard>

            <SectionCard
              title={isBn ? "২. শেখার ফলাফল ও প্রয়োজনীয় প্রস্তুতি" : "2. Outcomes & requirements"}
              description={isBn ? "প্রতি লাইনে একটি করে পয়েন্ট লিখুন।" : "Enter one item per line."}
            >
              <div className="form-grid two">
                {isBn ? (
                  <>
                    <label>
                      শেখার ফলাফল
                      <textarea
                        maxLength={3000}
                        name="learningOutcomesBn"
                        placeholder="প্রতি লাইনে একটি ফলাফল"
                        rows={4}
                      />
                    </label>
                    <label>
                      প্রয়োজনীয় প্রস্তুতি
                      <textarea
                        maxLength={3000}
                        name="requirementsBn"
                        placeholder="প্রতি লাইনে একটি প্রস্তুতি"
                        rows={4}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <label>
                      Learning outcomes
                      <textarea
                        maxLength={3000}
                        name="learningOutcomes"
                        placeholder="One outcome per line"
                        rows={4}
                      />
                    </label>
                    <label>
                      Requirements
                      <textarea
                        maxLength={3000}
                        name="requirements"
                        placeholder="One requirement per line"
                        rows={4}
                      />
                    </label>
                  </>
                )}
              </div>
            </SectionCard>
          </div>

          {/* Right 4 Columns: Sticky Media, Pricing & Enrollment */}
          <div className="space-y-5 lg:sticky lg:top-20 lg:col-span-4">
            <SectionCard
              title={isBn ? "কভার থাম্বনেইল ও ট্রেইলার" : "Cover thumbnail & trailer"}
              description={
                isBn
                  ? "১৬:৯ ছবি আপলোড করুন অথবা HTTPS লিংক দিন।"
                  : "Upload a 16:9 image or paste an HTTPS image URL."
              }
            >
              <ThumbnailPreviewEnhancer layout="stacked" locale={locale}>
                <div className="space-y-3">
                  <label className="form-field">
                    <span>
                      <ImagePlus className="mr-1 inline size-3.5 text-teal-600" />
                      {isBn ? "থাম্বনেইল ছবি আপলোড" : "Upload thumbnail photo"}
                    </span>
                    <input accept="image/jpeg,image/png,image/webp" name="thumbnailFile" type="file" />
                    <small>
                      {isBn
                        ? "JPG, PNG বা WEBP · সর্বোচ্চ ৫ MB"
                        : "JPG, PNG or WEBP · Max 5 MB · Use URL or upload, not both."}
                    </small>
                  </label>
                  <label className="form-field">
                    <span>{isBn ? "থাম্বনেইল ইমেজ লিংক (URL)" : "Thumbnail image URL"}</span>
                    <input maxLength={2000} name="thumbnailUrl" placeholder="https://..." type="text" />
                  </label>
                  <label className="form-field">
                    <span>{isBn ? "ট্রেইলার / ইন্ট্রো লিংক (ঐচ্ছিক)" : "Trailer / intro URL (optional)"}</span>
                    <input
                      maxLength={1000}
                      name="trailerUrl"
                      placeholder="https://www.youtube.com/watch?v=..."
                      type="url"
                    />
                  </label>
                </div>
              </ThumbnailPreviewEnhancer>
            </SectionCard>

            <SectionCard
              title={isBn ? "মূল্য ও এনরোলমেন্ট" : "Pricing & enrollment"}
              description={
                isBn ? "ফি এবং শিক্ষার্থীদের এক্সেস নিয়ম নির্ধারণ করুন।" : "Set price, duration, and access preferences."
              }
            >
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <label className="form-field">
                    <span>{isBn ? "মূল্য (টাকা)" : "Price (BDT)"}</span>
                    <input defaultValue="0" min="0" name="price" step="0.01" type="number" />
                  </label>
                  <label className="form-field">
                    <span>{isBn ? "পূর্বের মূল্য (টাকা)" : "Compare-at (BDT)"}</span>
                    <input
                      min="0"
                      name="compareAtPrice"
                      placeholder={isBn ? "ঐচ্ছিক" : "Optional"}
                      step="0.01"
                      type="number"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="form-field">
                    <span>{isBn ? "সময় (মিনিট)" : "Duration (min)"}</span>
                    <input defaultValue="0" min="0" name="estimatedMinutes" type="number" />
                  </label>
                  <label className="form-field">
                    <span>{isBn ? "পাঠদানের ভাষা" : "Teaching language"}</span>
                    <input defaultValue={isBn ? "বাংলা" : "English"} maxLength={60} name="language" />
                  </label>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="form-check rounded-lg border border-border bg-secondary/25 p-2.5">
                    <input name="isFeatured" type="checkbox" value="true" />
                    <span>
                      <strong>{isBn ? "ফিচার্ড কোর্স" : "Featured course"}</strong>
                      <small className="block text-[11px] text-muted-foreground">
                        {isBn ? "পাবলিক পেজে হাইলাইট করুন" : "Highlight on public catalog"}
                      </small>
                    </span>
                  </label>
                  <label className="form-check rounded-lg border border-border bg-secondary/25 p-2.5">
                    <input defaultChecked name="allowSelfEnrollment" type="checkbox" value="true" />
                    <span>
                      <strong>{isBn ? "নিজে এনরোলমেন্ট" : "Allow self enrollment"}</strong>
                      <small className="block text-[11px] text-muted-foreground">
                        {isBn ? "শিক্ষার্থীরা অনলাইনে ভর্তি হতে পারবেন" : "Learners can join online"}
                      </small>
                    </span>
                  </label>
                  <label className="form-check rounded-lg border border-border bg-secondary/25 p-2.5">
                    <input defaultChecked name="certificateEnabled" type="checkbox" value="true" />
                    <span>
                      <strong>{isBn ? "সার্টিফিকেট চালু" : "Enable certificate"}</strong>
                      <small className="block text-[11px] text-muted-foreground">
                        {isBn ? "কোর্স শেষে সার্টিফিকেট প্রদান" : "Award upon completion"}
                      </small>
                    </span>
                  </label>
                </div>

                <button
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
                  style={TEAL_BUTTON_STYLE}
                  type="submit"
                >
                  <GraduationCap className="size-4" />
                  <span>{isBn ? "কোর্স তৈরি করুন" : "Create course"}</span>
                </button>
              </div>
            </SectionCard>
          </div>
        </div>
      </form>
    </div>
  );
}
