import { notFound } from "next/navigation";
import { BlogArticle } from "@/components/blog/blog-article";
import { PublicShell } from "@/components/layout/public-shell";
import { requireWebsitePermission } from "@/lib/cms/admin";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function BlogPreviewPage({
  params,
}: {
  params: Promise<{ postId: string }>;
}) {
  const { postId } = await params;
  await requireWebsitePermission("website.cms.content.view", `/website-preview/blog/${postId}`);

  const post = await db.blogPost.findUnique({
    where: { id: postId },
    include: {
      category: { select: { id: true, name: true, slug: true } },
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
