import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const origin = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/about",
        "/our-expertise",
        "/appointment",
        "/programs",
        "/courses",
        "/shop",
        "/blog",
        "/contact",
        "/privacy",
        "/terms",
      ],
      disallow: [
        "/admin",
        "/super-admin",
        "/dashboard",
        "/api",
        "/login",
        "/register",
        "/verify",
        "/forgot-password",
        "/reset-password",
        "/admin-invitation",
        "/cart",
        "/checkout",
        "/order-success",
        "/payment",
        "/website-preview",
      ],
    },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
