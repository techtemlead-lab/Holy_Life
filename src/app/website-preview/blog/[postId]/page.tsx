import { notFound } from "next/navigation";
import { BlogArticle } from "@/components/blog/blog-article";
import { PublicShell } from "@/components/layout/public-shell";
import { requirePermission } from "@/lib/auth/authorization";
import { blogPostAccessWhere } from "@/lib/blog/admin-access";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function BlogPreviewPage({
  params,
}: {
  params: Promise<{ postId: string }>;
}) {
  const { postId } = await params;
  const session = await requirePermission("blog.content.article.view", `/website-preview/blog/${postId}`);

  const post = await db.blogPost.findFirst({
    where: { AND: [{ id: postId }, blogPostAccessWhere(session.user)] },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      author: { select: { doctorProfile: { select: { slug: true, status: true } } } },
      tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
    },
  });

  if (!post) notFound();

  return (
    <PublicShell>
      <BlogArticle post={post} preview />
    </PublicShell>
  );
}
