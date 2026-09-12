import { DepartmentOnlinePaymentsWorkspace } from "@/components/finance/department-payment-workspace";
export const dynamic = "force-dynamic";
export default function Page({ searchParams }: { searchParams: Promise<{ success?: string; error?: string; courseId?: string }> }) {
  return <DepartmentOnlinePaymentsWorkspace domain="LEARNING" searchParams={searchParams} />;
}
