import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { CertificateVerifier } from "@/components/learning/certificate-verifier";
import { getUiPreferences } from "@/lib/i18n/server";
import { verifyPublicCertificateByCode } from "@/lib/learning/certificate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Certificate Verification",
  description: "Official public verification record for a Holy Life Academy certificate.",
};

export default async function VerifyCertificateByCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const [{ code }, { locale }] = await Promise.all([params, getUiPreferences()]);
  const decoded = decodeURIComponent(code).trim();
  const initialResult = await verifyPublicCertificateByCode(decoded);

  return (
    <PublicShell>
      <section className="public-container py-10 sm:py-14">
        <CertificateVerifier
          initialCode={decoded.toUpperCase()}
          initialResult={initialResult}
          isBn={locale === "bn"}
        />
      </section>
    </PublicShell>
  );
}
