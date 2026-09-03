import type { Prisma } from "@/generated/prisma/client";
import { hasPermission, type AuthenticatedUser } from "@/lib/auth/session";

export type BlogPostAccessRecord = {
  authorId: string | null;
  status: "DRAFT" | "REVIEW" | "PUBLISHED" | "SCHEDULED" | "ARCHIVED";
};

const BROAD_ARTICLE_PERMISSIONS = [
  "blog.content.article.edit-any",
  "blog.content.article.review",
  "blog.content.article.publish",
  "blog.content.article.schedule",
  "blog.content.article.archive",
] as const;

export function canViewBlogWorkspace(user: AuthenticatedUser): boolean {
  return hasPermission(user, "blog.content.article.view");
}

export function canViewAllBlogPosts(user: AuthenticatedUser): boolean {
  return user.isSuperAdmin || BROAD_ARTICLE_PERMISSIONS.some((key) => hasPermission(user, key));
}

export function blogPostAccessWhere(user: AuthenticatedUser): Prisma.BlogPostWhereInput {
  return canViewAllBlogPosts(user) ? {} : { authorId: user.id };
}

export function canEditBlogPost(user: AuthenticatedUser, post: BlogPostAccessRecord): boolean {
  if (post.status === "ARCHIVED") return false;
  if (hasPermission(user, "blog.content.article.edit-any")) return true;
  return (
    post.status === "DRAFT" &&
    post.authorId === user.id &&
    hasPermission(user, "blog.content.article.edit-own")
  );
}

export function canSubmitBlogPost(user: AuthenticatedUser, post: BlogPostAccessRecord): boolean {
  if (post.status !== "DRAFT" || !hasPermission(user, "blog.content.article.submit")) return false;
  return post.authorId === user.id || hasPermission(user, "blog.content.article.edit-any");
}

export function canReviewBlogPost(user: AuthenticatedUser, post: BlogPostAccessRecord): boolean {
  return post.status === "REVIEW" && hasPermission(user, "blog.content.article.review");
}
