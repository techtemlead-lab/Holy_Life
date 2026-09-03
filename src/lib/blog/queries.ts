import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

const DEFAULT_PAGE_SIZE = 9;

function liveBlogWhere(now = new Date()): Prisma.BlogPostWhereInput {
  return {
    OR: [
      { status: "PUBLISHED" },
      { status: "SCHEDULED", publishedAt: { lte: now } },
    ],
  };
}

export async function listPublishedBlogPosts(input: {
  q?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}) {
  const q = (input.q ?? "").trim().slice(0, 120);
  const category = (input.category ?? "").trim().slice(0, 100);
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.max(1, Math.min(24, input.pageSize ?? DEFAULT_PAGE_SIZE));
  const now = new Date();

  const filters: Prisma.BlogPostWhereInput[] = [liveBlogWhere(now)];

  if (q) {
    filters.push({
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { excerpt: { contains: q, mode: "insensitive" } },
        { authorName: { contains: q, mode: "insensitive" } },
        { category: { is: { name: { contains: q, mode: "insensitive" } } } },
        { tags: { some: { tag: { name: { contains: q, mode: "insensitive" } } } } },
      ],
    });
  }

  if (category) {
    filters.push({ category: { is: { slug: category, isActive: true } } });
  }

  const where: Prisma.BlogPostWhereInput = { AND: filters };

  const [items, total, categories] = await Promise.all([
    db.blogPost.findMany({
      where,
      orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        author: { select: { doctorProfile: { select: { slug: true, status: true } } } },
        tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
      },
    }),
    db.blogPost.count({ where }),
    db.blogCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return {
    items,
    total,
    page: Math.min(page, pageCount),
    pageCount,
    pageSize,
    categories,
  };
}

export async function getPublishedBlogPost(slug: string) {
  return db.blogPost.findFirst({
    where: {
      slug,
      AND: [liveBlogWhere(new Date())],
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      author: { select: { doctorProfile: { select: { slug: true, status: true } } } },
      tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
    },
  });
}

export async function getRelatedBlogPosts(input: {
  postId: string;
  categoryId?: string | null;
  tagIds?: string[];
  take?: number;
}) {
  const relationFilters: Prisma.BlogPostWhereInput[] = [];

  if (input.categoryId) relationFilters.push({ categoryId: input.categoryId });
  if (input.tagIds?.length) {
    relationFilters.push({ tags: { some: { tagId: { in: input.tagIds.slice(0, 12) } } } });
  }

  const filters: Prisma.BlogPostWhereInput[] = [
    liveBlogWhere(new Date()),
    { id: { not: input.postId } },
  ];

  if (relationFilters.length) filters.push({ OR: relationFilters });

  return db.blogPost.findMany({
    where: { AND: filters },
    orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
    take: Math.max(1, Math.min(6, input.take ?? 3)),
    include: {
      category: { select: { name: true, slug: true } },
    },
  });
}

export async function listBlogSitemapPosts() {
  try {
    return await db.blogPost.findMany({
      where: liveBlogWhere(new Date()),
      orderBy: { publishedAt: "desc" },
      select: { slug: true, updatedAt: true, publishedAt: true },
    });
  } catch (error) {
    console.error("Blog sitemap query failed", error);
    return [];
  }
}
