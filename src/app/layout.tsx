import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

const productionOrigin = process.env.APP_URL ?? "https://holylife.techteamlead.com";

export const metadata: Metadata = {
  metadataBase: new URL(productionOrigin),
  applicationName: "Holy Life",
  title: {
    default: "Holy Life",
    template: "%s | Holy Life",
  },
  description:
    "Holy Life health, fitness, wellness, learning, and commerce platform.",
  icons: {
    icon: [{ url: "/brand-mark.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    type: "website",
    siteName: "Holy Life",
    title: "Holy Life",
    description:
      "Doctor appointments, wellness learning, and selected healthy products in one member experience.",
  },
  twitter: {
    card: "summary",
    title: "Holy Life",
    description:
      "Doctor appointments, wellness learning, and selected healthy products in one member experience.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
