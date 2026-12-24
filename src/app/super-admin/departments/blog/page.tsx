import { ButtonLink, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BlogPostStatusBadge } from "@/components/blog/blog-status";
import { requireSuperAdminSession } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SuperAdminBlogDepartmentPage() {
  await requireSuperAdminSession("/super-admin/departments/blog");

  const [published, review, drafts, scheduled, authors, recentPosts] = await Promise.all([
    db.blogPost.count({ where: { status: "PUBLISHED" } }),
    db.blogPost.count({ where: { status: "REVIEW" } }),
    db.blogPost.count({ where: { status: "DRAFT" } }),
    db.blogPost.count({ where: { status: "SCHEDULED" } }),
    db.blogPost.findMany({
      where: { authorId: { not: null } },
      distinct: ["authorId"],
      select: { authorId: true },
    }),
    db.blogPost.findMany({
      orderBy: { updatedAt: "desc" },
      take: 8,
      include: { category: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="admin-page department-control-page department-control-blog">
      <PageHeader
        breadcrumbs={[
          { label: "Super Admin", href: "/super-admin" },
          { label: "Department control", href: "/super-admin/control/departments" },
          { label: "Blog" },
        ]}
        eyebrow="Owner department overview"
        title="Blog control"
        description="Owner-level visibility into the editorial pipeline, Doctor authors, publishing lifecycle, taxonomy, and public Blog. Article operations remain permission and author-scope enforced."
        actions={<ButtonLink href="/admin/blog" icon="file">Open Blog operations</ButtonLink>}
      />

      <div className="metric-grid metric-grid-four department-control-metrics blog-control-metrics">
        <MetricCard icon="globe" label="Published articles" value={String(published)} helper="Public now" tone="success" />
        <MetricCard icon="clipboard" label="In review" value={String(review)} helper="Editorial queue" tone={review ? "warning" : "success"} />
        <MetricCard icon="file" label="Drafts" value={String(drafts)} helper="Editable drafts" />
        <MetricCard icon="calendar" label="Scheduled" value={String(scheduled)} helper={`${authors.length} linked author${authors.length === 1 ? "" : "s"}`} />
      </div>

      <div className="blog-control-relationship" aria-label="Blog and Our Expertise connection">
        <div>
          <strong>Our Expertise ↔ Blog</strong>
          <span>Doctor profiles stay Healthcare-owned. When a Blog author has an ACTIVE Doctor profile, the public article links that author directly to /our-expertise/[slug].</span>
        </div>
        <div className="blog-control-relationship-flow" aria-hidden="true">
          <span>Doctor profile</span>
          <b>→</b>
          <span>Own draft</span>
          <b>→</b>
          <span>Editorial review</span>
          <b>→</b>
          <span>Public Blog</span>
        </div>
      </div>

      <div className="two-column-grid blog-control-main-grid">
        <SectionCard className="blog-control-access-card" title="Operational access" description="Use one Blog engine across public, Admin, Doctor authoring, and owner oversight.">
          <div className="platform-control-grid department-action-grid">
            <ButtonLink href="/admin/blog" variant="secondary">Articles</ButtonLink>
            <ButtonLink href="/admin/blog/create" variant="secondary">Create article</ButtonLink>
            <ButtonLink href="/admin/blog/categories" variant="secondary">Categories</ButtonLink>
            <ButtonLink href="/admin/blog/tags" variant="secondary">Tags</ButtonLink>
            <ButtonLink href="/blog" variant="secondary">Public Blog</ButtonLink>
            <ButtonLink href="/our-expertise" variant="secondary">Our Expertise</ButtonLink>
          </div>
        </SectionCard>

        <SectionCard className="blog-control-boundary-card" title="Editorial boundary" description="Publishing authority is separate from Doctor authorship.">
          <div className="settings-list">
            <div><span><strong>Doctor authors</strong><small>Create and edit their own DRAFT articles, then submit for review.</small></span><StatusBadge tone="info">Scoped</StatusBadge></div>
            <div><span><strong>Review state</strong><small>Submission locks Doctor editing until a reviewer returns the article to draft.</small></span><StatusBadge tone="success">Enforced</StatusBadge></div>
            <div><span><strong>Publishing</strong><small>Publish, schedule, archive, and taxonomy controls require dedicated Blog permissions.</small></span><StatusBadge tone="success">Protected</StatusBadge></div>
            <div><span><strong>Our Expertise link</strong><small>Only ACTIVE Doctor authors receive a public profile link; Blog never owns or duplicates Doctor profile data.</small></span><StatusBadge tone="info">Connected</StatusBadge></div>
          </div>
        </SectionCard>
      </div>

      <SectionCard className="blog-control-recent-card" title="Recent articles" description={`${recentPosts.length} most recently updated`} action={<ButtonLink href="/admin/blog" variant="quiet">Manage articles</ButtonLink>}>
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Article</TableHead><TableHead>Author</TableHead><TableHead>Category</TableHead><TableHead>Status</TableHead><TableHead>Updated</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
            <TableBody>
              {recentPosts.map((post) => (
                <TableRow key={post.id}>
                  <TableCell><strong>{post.title}</strong><span>/{post.slug}</span></TableCell>
                  <TableCell>{post.authorName}</TableCell>
                  <TableCell>{post.category?.name ?? "Uncategorized"}</TableCell>
                  <TableCell><BlogPostStatusBadge status={post.status} /></TableCell>
                  <TableCell>{post.updatedAt.toLocaleDateString("en-GB")}</TableCell>
                  <TableCell><ButtonLink href={`/admin/blog/${post.id}`} variant="secondary">Open</ButtonLink></TableCell>
                </TableRow>
              ))}
              {!recentPosts.length ? <TableRow className="hover:bg-transparent"><TableCell colSpan={6}>No Blog articles have been created yet.</TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
