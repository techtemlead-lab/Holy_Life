import { DepartmentManualPaymentsWorkspace } from "@/components/finance/department-payment-workspace";
export const dynamic = "force-dynamic";
export default function Page({ searchParams }: { searchParams: Promise<{ status?: string; search?: string; page?: string; success?: string; error?: string }> }) {
  return <DepartmentManualPaymentsWorkspace domain="HEALTHCARE" searchParams={searchParams} />;
}
