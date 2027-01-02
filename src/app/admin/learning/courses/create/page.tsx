import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CourseCreateStudio } from "@/components/learning/course-create-studio";
import { PageHeader } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission, isDoctorUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getLocale } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await requirePermission("learning.courses.course.create", "/admin/learning/courses/create");
  const locale = await getLocale();
  const isBn = locale === "bn";
  const isDoctor = isDoctorUser(session.user);
  const canPublish = hasPermission(session.user, "learning.courses.course.publish");
  const query = await searchParams;

  const [categories, instructors, doctors] = await Promise.all([
    db.courseCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, nameBn: true },
    }),
    db.instructorProfile.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, nameBn: true, title: true, userId: true },
    }),
    db.doctorProfile.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: { id: true, userId: true, name: true, nameBn: true, specialization: true },
    }),
  ]);

  const linkedInstructorUserIds = new Set(
    instructors.map((item) => item.userId).filter((value): value is string => Boolean(value)),
  );
  const doctorOptions = doctors.filter(
    (doc) => !doc.userId || !linkedInstructorUserIds.has(doc.userId),
  );

  let defaultInstructorValue = "";
  let doctorDisplayName: string | undefined;

  if (isDoctor) {
    const ownInstructor = instructors.find((item) => item.userId === session.user.id);
    const ownDoctor = doctors.find((item) => item.userId === session.user.id);
    if (ownInstructor) {
      defaultInstructorValue = ownInstructor.id;
      doctorDisplayName = isBn ? ownInstructor.nameBn || ownInstructor.name : ownInstructor.name;
    } else if (ownDoctor) {
      defaultInstructorValue = `doctor:${ownDoctor.id}`;
      doctorDisplayName = isBn ? ownDoctor.nameBn || ownDoctor.name : ownDoctor.name;
    }
  }

  return (
    <div className="admin-page space-y-5 pb-10">
      <PageHeader
        actions={
          <Link
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-secondary"
            href="/admin/learning/courses"
          >
            <ArrowLeft className="size-3.5" />
            <span>{isBn ? "কোর্স তালিকায় ফিরুন" : "Back to courses"}</span>
          </Link>
        }
        breadcrumbs={[
          { label: isBn ? "অ্যাডমিন" : "Admin", href: "/admin" },
          { label: isBn ? "কোর্সসমূহ" : "Courses", href: "/admin/learning/courses" },
          { label: isBn ? "নতুন কোর্স" : "Create course" },
        ]}
        description={
          isBn
            ? "থাম্বনেইল, ডাক্তার/প্রশিক্ষক, মূল্য ও বিবরণ দিয়ে লাইভ প্রিভিউসহ কোর্স তৈরি করুন — তারপর সরাসরি মডিউল ও ভিডিও যুক্ত করুন।"
            : "Build your course with live catalog preview, automatic Doctor-as-Instructor linking, pricing, and instant jump to modules & videos."
        }
        eyebrow={isBn ? "কোর্স স্টুডিও" : "Course studio"}
        title={isBn ? "নতুন কোর্স তৈরি করুন" : "Create course"}
      />

      {query.error ? <div className="form-alert error">{query.error}</div> : null}

      <CourseCreateStudio
        canPublish={canPublish}
        categories={categories}
        defaultInstructorValue={defaultInstructorValue}
        doctorDisplayName={doctorDisplayName}
        doctorOptions={doctorOptions}
        instructors={instructors}
        isDoctor={isDoctor}
        locale={locale}
      />
    </div>
  );
}
