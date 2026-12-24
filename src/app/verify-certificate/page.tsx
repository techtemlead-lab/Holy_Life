import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { CertificateVerifier } from "@/components/learning/certificate-verifier";
import { getUiPreferences } from "@/lib/i18n/server";
import { verifyPublicCertificateByCode } from "@/lib/learning/certificate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify Certificate",
  description:
    "Verify the authenticity of any Holy Life Academy course completion certificate using its issue key.",
};

export default async function VerifyCertificatePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, getUiPreferences()]);
  const rawCode = (params.code ?? "").trim();
  const initialResult = rawCode ? await verifyPublicCertificateByCode(rawCode) : null;

  return (
    <PublicShell>
      <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <CertificateVerifier
          initialCode={rawCode}
          initialResult={initialResult}
          isBn={locale === "bn"}
        />
      </section>
    </PublicShell>
  );
}
