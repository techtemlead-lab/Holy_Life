import { DepartmentOnlinePaymentsWorkspace } from "@/components/finance/department-payment-workspace";
export const dynamic = "force-dynamic";
export default function Page({ searchParams }: { searchParams: Promise<{ success?: string; error?: string }> }) {
  return <DepartmentOnlinePaymentsWorkspace domain="HEALTHCARE" searchParams={searchParams} />;
}
