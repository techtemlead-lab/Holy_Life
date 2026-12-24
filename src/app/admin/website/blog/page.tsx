import Link from "next/link";
import { Prisma } from "@/generated/prisma/client";
import { BlogAdminTabs } from "@/components/blog/blog-admin-tabs";
import { BlogPostStatusBadge } from "@/components/blog/blog-status";
import { ClinicalStatStrip } from "@/components/clinical/doctor-ui";
import { ManagementSearch, PageHeader, SectionCard } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { blogPostAccessWhere } from "@/lib/blog/admin-access";
import { db } from "@/lib/db";

const PAGE_SIZE = 20;

function pageHref(input: {
  q: string;
  status: string;
  category: string;
  featured: string;
  page: number;
}) {
  const params = new URLSearchParams();
  if (input.q) params.set("q", input.q);
  if (input.status) params.set("status", input.status);
  if (input.category) params.set("category", input.category);
  if (input.featured) params.set("featured", input.featured);
  if (input.page > 1) params.set("page", String(input.page));
  const query = params.toString();
  return query ? `/admin/blog?${query}` : "/admin/blog";
}

export default async function BlogManagementPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
    q?: string;
    status?: string;
    category?: string;
    featured?: string;
    page?: string;
  }>;
}) {
  const query = await searchParams;
  const session = await requirePermission("blog.content.article.view", "/admin/blog");
  const canCreate = hasPermission(session.user, "blog.content.article.create");
  const canManageTaxonomy =
    hasPermission(session.user, "blog.taxonomy.category.manage") ||
    hasPermission(session.user, "blog.taxonomy.tag.manage");

  const q = (query.q ?? "").trim().slice(0, 120);
  const allowedStatuses = new Set(["DRAFT", "REVIEW", "PUBLISHED", "SCHEDULED", "ARCHIVED"]);
  const status = allowedStatuses.has(query.status ?? "") ? query.status! : "";
  const category = (query.category ?? "").trim().slice(0, 100);
  const featured = query.featured === "YES" || query.featured === "NO" ? query.featured : "";
  const requestedPage = Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1);

  const filters: Prisma.BlogPostWhereInput[] = [];

  if (q) {
    filters.push({
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
        { excerpt: { contains: q, mode: "insensitive" } },
        { authorName: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  if (status) filters.push({ status: status as "DRAFT" | "REVIEW" | "PUBLISHED" | "SCHEDULED" | "ARCHIVED" });
  if (category) filters.push({ category: { is: { slug: category } } });
  if (featured) filters.push({ isFeatured: featured === "YES" });

  const accessWhere = blogPostAccessWhere(session.user);
  const where: Prisma.BlogPostWhereInput = {
    AND: [accessWhere, ...(filters.length ? filters : [])],
  };

  const [total, published, review, scheduled, drafts, categories] = await Promise.all([
    db.blogPost.count({ where }),
    db.blogPost.count({ where: { AND: [accessWhere, { status: "PUBLISHED" }] } }),
    db.blogPost.count({ where: { AND: [accessWhere, { status: "REVIEW" }] } }),
    db.blogPost.count({ where: { AND: [accessWhere, { status: "SCHEDULED" }] } }),
    db.blogPost.count({ where: { AND: [accessWhere, { status: "DRAFT" }] } }),
    db.blogCategory.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, slug: true, isActive: true } }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);

  const posts = await db.blogPost.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: {
      category: { select: { name: true, slug: true } },
      _count: { select: { tags: true } },
    },
  });

  return (
    <div className="admin-page management-mode-stack doctor-workspace-page">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Blog" },
        ]}
        description="Create, schedule, publish, archive, and optimize Holy Life articles from one workspace."
        eyebrow="Blog department"
        title="Blog & articles"
      />

      <BlogAdminTabs active="posts" canCreate={canCreate} canManageTaxonomy={canManageTaxonomy} />

      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}

      <ClinicalStatStrip
        ariaLabel="Blog article summary"
        items={[
          {
            label: "Published",
            value: String(published),
            helper: "Live now",
            icon: "globe",
            tone: "success",
            href: "/admin/blog?status=PUBLISHED",
          },
          {
            label: "In review",
            value: String(review),
            helper: "Editorial queue",
            icon: "permission",
            tone: "warning",
            href: "/admin/blog?status=REVIEW",
          },
          {
            label: "Scheduled",
            value: String(scheduled),
            helper: "Future publish",
            icon: "calendar",
            tone: "info",
            href: "/admin/blog?status=SCHEDULED",
          },
          {
            label: "Drafts",
            value: String(drafts),
            helper: "Editable drafts",
            icon: "clipboard",
            tone: "health",
            href: "/admin/blog?status=DRAFT",
          },
        ]}
      />

      <SectionCard title="Blog posts" description={`${total} matching article${total === 1 ? "" : "s"}`}>
        <ManagementSearch
          action="/admin/blog"
          filterCount={3}
          hasActiveFilters={Boolean(status || category || featured)}
          placeholder="Search title, slug, excerpt or author"
          query={q}
          resultLabel={`${posts.length} shown`}
        >
          <select aria-label="Filter posts by status" className="management-filter-control" defaultValue={status} name="status">
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="REVIEW">In review</option>
            <option value="PUBLISHED">Published</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="ARCHIVED">Archived</option>
          </select>

          <select aria-label="Filter posts by category" className="management-filter-control" defaultValue={category} name="category">
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}{item.isActive ? "" : " (inactive)"}
              </option>
            ))}
          </select>

          <select aria-label="Filter posts by featured status" className="management-filter-control" defaultValue={featured} name="featured">
            <option value="">Any feature state</option>
            <option value="YES">Featured only</option>
            <option value="NO">Not featured</option>
          </select>
        </ManagementSearch>

        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Article</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Author</TableHead>
                <TableHead>Publish</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {posts.map((post) => (
                <TableRow key={post.id}>
                  <TableCell>
                    <strong className="block font-semibold text-foreground">{post.title}</strong>
                    <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                      /{post.slug} · {post._count.tags} tags{post.isFeatured ? " · featured" : ""}
                    </span>
                  </TableCell>
                  <TableCell><BlogPostStatusBadge status={post.status} /></TableCell>
                  <TableCell className="text-xs font-medium text-foreground">{post.category?.name ?? "Uncategorized"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{post.authorName}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    <strong>{post.publishedAt ? post.publishedAt.toLocaleDateString("en-GB") : "—"}</strong>
                    <span>{post.status === "SCHEDULED" && post.publishedAt ? post.publishedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : ""}</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                    {post.updatedAt.toLocaleDateString("en-GB")}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link className="ui-button ui-button-secondary" href={`/admin/blog/${post.id}`}>
                      Open
                    </Link>
                  </TableCell>
                </TableRow>
              ))}

              {!posts.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell className="py-8 text-center text-xs text-muted-foreground" colSpan={7}>
                    No blog post matches the current search and filters.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>

        {pageCount > 1 ? (
          <nav className="management-pagination" aria-label="Blog post pagination">
            <Link
              aria-disabled={page <= 1}
              className={`ui-button ui-button-secondary ${page <= 1 ? "is-disabled" : ""}`}
              href={pageHref({ q, status, category, featured, page: Math.max(1, page - 1) })}
            >
              Previous
            </Link>
            <span>Page {page} of {pageCount}</span>
            <Link
              aria-disabled={page >= pageCount}
              className={`ui-button ui-button-secondary ${page >= pageCount ? "is-disabled" : ""}`}
              href={pageHref({ q, status, category, featured, page: Math.min(pageCount, page + 1) })}
            >
              Next
            </Link>
          </nav>
        ) : null}
      </SectionCard>
    </div>
  );
}
