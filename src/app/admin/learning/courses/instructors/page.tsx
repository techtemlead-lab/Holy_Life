import { ManagementModeTabs, ManagementSearch, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; q?: string; view?: string; status?: string }>;
}) {
  await requirePermission("learning.courses.course.edit", "/admin/learning/courses/instructors");
  const query = await searchParams;
  const mode = query.view === "add" || Boolean(query.error) ? "add" : "data";
  const q = (query.q ?? "").trim().slice(0, 120);
  const status = ["ACTIVE", "INACTIVE"].includes(query.status ?? "") ? query.status ?? "" : "";

  const rawInstructors = mode === "data"
    ? await db.instructorProfile.findMany({
        where: q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { nameBn: { contains: q, mode: "insensitive" } },
                { slug: { contains: q, mode: "insensitive" } },
                { title: { contains: q, mode: "insensitive" } },
                { titleBn: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
                { phone: { contains: q, mode: "insensitive" } },
              ],
            }
          : undefined,
        include: { _count: { select: { courses: true } } },
        orderBy: { name: "asc" },
        take: 200,
      })
    : [];

  const instructors = rawInstructors.filter(
    (item) => !status || (status === "ACTIVE" ? item.isActive : !item.isActive),
  );

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader
        eyebrow="Learning faculty"
        title="Instructors"
        description="Manage instructor identity, expertise, contact details and profile media separately from categories."
      />
      <ManagementModeTabs
        addLabel="Add instructor"
        baseHref="/admin/learning/courses/instructors"
        dataLabel="Instructors"
        mode={mode}
      />
      {query.error ? <div className="form-alert error">{query.error}</div> : null}
      {query.success ? <div className="form-alert success">{query.success}</div> : null}

      {mode === "data" ? (
        <SectionCard title="Instructor data" description={`${instructors.length} instructor record${instructors.length === 1 ? "" : "s"}`}>
          <ManagementSearch
            action="/admin/learning/courses/instructors"
            filterCount={1}
            hasActiveFilters={Boolean(status)}
            placeholder="Search instructor, title, email or phone"
            query={q}
            resultLabel={`${instructors.length} shown`}
          >
            <select
              aria-label="Filter instructors by status"
              className="management-filter-control"
              defaultValue={status}
              name="status"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </ManagementSearch>
          <div className="managed-record-list">
            {instructors.map((item) => (
              <details className="managed-record" key={item.id}>
                <summary>
                  <span>
                    <strong>{item.nameBn || item.name}</strong>
                    <small>{item.titleBn || item.title || "Instructor"} · {item._count.courses} course</small>
                  </span>
                  <StatusBadge tone={item.isActive ? "success" : "neutral"}>
                    {item.isActive ? "ACTIVE" : "INACTIVE"}
                  </StatusBadge>
                </summary>
                <form action={`/api/admin/learning/instructors/${item.id}`} className="panel-form managed-record-form" encType="multipart/form-data" method="post">
                  {item.photoUrl ? <img className="admin-media-preview admin-media-preview-avatar" src={item.photoUrl} alt={item.name} /> : null}
                  <div className="panel-form-grid">
                    <label>নাম (English)<input defaultValue={item.name} maxLength={120} name="name" required /></label>
                    <label>নাম (বাংলা)<input defaultValue={item.nameBn ?? ""} maxLength={120} name="nameBn" /></label>
                    <label>Slug<input defaultValue={item.slug} maxLength={120} name="slug" required /></label>
                    <label>Title (English)<input defaultValue={item.title ?? ""} maxLength={160} name="title" /></label>
                    <label>Title (বাংলা)<input defaultValue={item.titleBn ?? ""} maxLength={160} name="titleBn" /></label>
                    <label>Email<input defaultValue={item.email ?? ""} maxLength={200} name="email" type="email" /></label>
                    <label>Phone<input defaultValue={item.phone ?? ""} maxLength={30} name="phone" /></label>
                    <label className="form-span-2">Replacement photo URL<input maxLength={2000} name="photoUrl" placeholder="https://..." type="text" /></label>
                    <label className="form-span-2">Upload replacement photo<input accept="image/jpeg,image/png,image/webp" name="photoFile" type="file" /><small>Leave both blank to keep the current photo.</small></label>
                    {item.photoUrl ? <label className="form-checkbox form-span-2"><input name="removePhoto" type="checkbox" /><span>Remove current photo</span></label> : null}
                    <label className="form-span-2">Expertise (English)<textarea defaultValue={item.expertise.join("\n")} maxLength={500} name="expertise" rows={3} /></label>
                    <label className="form-span-2">Expertise (বাংলা)<textarea defaultValue={item.expertiseBn.join("\n")} maxLength={500} name="expertiseBn" rows={3} /></label>
                    <label className="form-span-2">Bio (English)<textarea defaultValue={item.bio ?? ""} maxLength={2000} name="bio" rows={4} /></label>
                    <label className="form-span-2">পরিচিতি (বাংলা)<textarea defaultValue={item.bioBn ?? ""} maxLength={2000} name="bioBn" rows={4} /></label>
                  </div>
                  <label className="form-checkbox"><input defaultChecked={item.isActive} name="isActive" type="checkbox" value="true" /><span>Active</span></label>
                  <button className="ui-button ui-button-secondary" type="submit">Update instructor</button>
                </form>
              </details>
            ))}
            {!instructors.length ? <p>No instructor matches this search.</p> : null}
          </div>
        </SectionCard>
      ) : (
        <SectionCard title="Add instructor" description="Create one instructor profile for course assignment.">
          <form action="/api/admin/learning/instructors" className="panel-form" encType="multipart/form-data" method="post">
            <div className="panel-form-grid">
              <label>নাম (English)<input maxLength={120} name="name" required /></label>
              <label>নাম (বাংলা)<input maxLength={120} name="nameBn" /></label>
              <label>Title (English)<input maxLength={160} name="title" /></label>
              <label>Title (বাংলা)<input maxLength={160} name="titleBn" /></label>
              <label>Email<input maxLength={200} name="email" type="email" /></label>
              <label>Phone<input maxLength={30} name="phone" /></label>
              <label className="form-span-2">Photo URL<input maxLength={2000} name="photoUrl" placeholder="https://..." type="text" /></label>
              <label className="form-span-2">Upload photo<input accept="image/jpeg,image/png,image/webp" name="photoFile" type="file" /><small>JPG, PNG or WEBP · Max 5 MB · Use URL or upload, not both.</small></label>
              <label className="form-span-2">Expertise (English)<textarea maxLength={500} name="expertise" placeholder="One item per line" rows={3} /></label>
              <label className="form-span-2">Expertise (বাংলা)<textarea maxLength={500} name="expertiseBn" placeholder="প্রতি লাইনে একটি বিষয়" rows={3} /></label>
              <label className="form-span-2">Bio (English)<textarea maxLength={2000} name="bio" rows={4} /></label>
              <label className="form-span-2">পরিচিতি (বাংলা)<textarea maxLength={2000} name="bioBn" rows={4} /></label>
            </div>
            <label className="form-checkbox"><input defaultChecked name="isActive" type="checkbox" value="true" /><span>Keep active</span></label>
            <button className="ui-button ui-button-primary" type="submit">Create instructor</button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
