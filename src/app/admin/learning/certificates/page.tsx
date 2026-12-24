import Link from "next/link";
import { Award, ExternalLink } from "lucide-react";
import { MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
        <div className="data-table-wrap">
          <Table className="data-table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Certificate code</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Issued date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Verify</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {certificates.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-foreground">
                      <Award className="size-3.5 text-teal-600" />
                      {item.code}
                    </span>
                  </TableCell>
                  <TableCell>
                    <strong className="block text-xs font-semibold text-foreground">{item.user.name}</strong>
                    <span className="text-[11px] text-muted-foreground">{item.user.email}</span>
                  </TableCell>
                  <TableCell className="text-xs font-medium text-foreground">{item.course.title}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {item.issuedAt.toLocaleDateString("en-BD")}
                  </TableCell>
                  <TableCell>
                    <StatusBadge tone={item.status === "ISSUED" ? "success" : "danger"}>
                      {item.status}
                    </StatusBadge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-secondary/50 px-2.5 text-[11px] font-semibold text-foreground hover:bg-secondary"
                      href={`/verify-certificate/${encodeURIComponent(item.code)}`}
                      target="_blank"
                    >
                      <span>Verify</span>
                      <ExternalLink className="size-3" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
              {!certificates.length ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell className="py-8 text-center text-xs text-muted-foreground" colSpan={6}>
                    No certificates have been issued yet.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
