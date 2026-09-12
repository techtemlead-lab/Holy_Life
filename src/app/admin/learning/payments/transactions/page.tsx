import { DepartmentTransactionsWorkspace } from "@/components/finance/department-payment-workspace";
export const dynamic = "force-dynamic";
export default function Page({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; courseId?: string }> }) {
  return <DepartmentTransactionsWorkspace domain="LEARNING" searchParams={searchParams} />;
}
