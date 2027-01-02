import { redirect } from "next/navigation";
import { getCurrentSession, isAdminUser } from "@/lib/auth/session";
import { safeReturnTo } from "@/lib/auth/request";

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const params = await searchParams;
  const returnTo = safeReturnTo(params.returnTo ?? null);
  const session = await getCurrentSession();

  if (!session) {
    redirect(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  }

  if (session.user.isSuperAdmin) {
    redirect("/super-admin");
  }

  if (isAdminUser(session.user) && returnTo === "/dashboard") {
    redirect("/admin");
  }

  redirect(returnTo);
}
