import type { MetadataRoute } from "next";
import { listBlogSitemapPosts } from "@/lib/blog/queries";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const routes = [
  { path: "/", changeFrequency: "weekly" as const, priority: 1 },
  { path: "/about", changeFrequency: "monthly" as const, priority: 0.7 },
  { path: "/services", changeFrequency: "monthly" as const, priority: 0.8 },
  { path: "/about-dr-kawsar-ahmed", changeFrequency: "monthly" as const, priority: 0.7 },
  { path: "/meet-our-founder", changeFrequency: "monthly" as const, priority: 0.7 },
  { path: "/our-expertise", changeFrequency: "daily" as const, priority: 0.9 },
  { path: "/appointment", changeFrequency: "weekly" as const, priority: 0.9 },
  { path: "/programs", changeFrequency: "monthly" as const, priority: 0.7 },
  { path: "/courses", changeFrequency: "daily" as const, priority: 0.8 },
  { path: "/shop", changeFrequency: "daily" as const, priority: 0.8 },
  { path: "/blog", changeFrequency: "weekly" as const, priority: 0.7 },
  { path: "/contact", changeFrequency: "monthly" as const, priority: 0.5 },
  { path: "/privacy", changeFrequency: "yearly" as const, priority: 0.3 },
  { path: "/terms", changeFrequency: "yearly" as const, priority: 0.3 },
];

async function listExpertiseSitemapProfiles() {
  try {
    return await db.doctorProfile.findMany({
      where: { status: "ACTIVE", department: { isActive: true } },
      orderBy: { updatedAt: "desc" },
      select: { slug: true, updatedAt: true },
    });
  } catch (error) {
    console.error("Expertise sitemap query failed", error);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const lastModified = new Date();
  const [blogPosts, experts] = await Promise.all([listBlogSitemapPosts(), listExpertiseSitemapProfiles()]);

  return [
    ...routes.map((route) => ({
      url: `${origin}${route.path === "/" ? "" : route.path}`,
      lastModified,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...experts.map((doctor) => ({
      url: `${origin}/our-expertise/${doctor.slug}`,
      lastModified: doctor.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.75,
    })),
    ...blogPosts.map((post) => ({
      url: `${origin}/blog/${post.slug}`,
      lastModified: post.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.55,
    })),
  ];
}
