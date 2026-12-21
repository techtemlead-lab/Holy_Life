import Link from "next/link";
import { Award, ExternalLink } from "lucide-react";
import { MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requirePermission("learning.certificates.certificate.issue", "/admin/learning/certificates");
  const certificates = await db.courseCertificate.findMany({
    include: { course: true, user: { select: { name: true, email: true } } },
    orderBy: { issuedAt: "desc" },
    take: 150,
  });

  const issuedCount = certificates.filter((c) => c.status === "ISSUED").length;
  const revokedCount = certificates.length - issuedCount;

  return (
    <div className="admin-page space-y-6">
      <PageHeader
        eyebrow="Learning"
        title="Certificates"
        description="Verified completion credentials issued automatically or manually from completed course enrollments."
      />

      <div className="metric-grid">
        <MetricCard icon="check" label="Issued certificates" value={String(issuedCount)} helper="Active credentials" tone="success" />
        <MetricCard icon="file" label="Total records" value={String(certificates.length)} helper={`${revokedCount} revoked`} tone="neutral" />
      </div>

      <SectionCard title="Issued certificates" description={`${certificates.length} certificate record${certificates.length === 1 ? "" : "s"}`}>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-secondary/45 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Certificate code</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Issued date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Verify</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {certificates.map((item) => (
                <tr className="transition-colors hover:bg-secondary/25" key={item.id}>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-foreground">
                      <Award className="size-3.5 text-teal-600" />
                      {item.code}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <strong className="block text-xs font-semibold text-foreground">{item.user.name}</strong>
                    <span className="text-[11px] text-muted-foreground">{item.user.email}</span>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-foreground">{item.course.title}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    {item.issuedAt.toLocaleDateString("en-BD")}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={item.status === "ISSUED" ? "success" : "danger"}>
                      {item.status}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-secondary/50 px-2.5 text-[11px] font-semibold text-foreground hover:bg-secondary"
                      href={`/verify-certificate/${encodeURIComponent(item.code)}`}
                      target="_blank"
                    >
                      <span>Verify</span>
                      <ExternalLink className="size-3" />
                    </Link>
                  </td>
                </tr>
              ))}
              {!certificates.length ? (
                <tr>
                  <td className="px-4 py-8 text-center text-xs text-muted-foreground" colSpan={6}>
                    No certificates have been issued yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
