import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthAlert, AuthShell } from "@/components/auth/auth-shell";
import { authConfig } from "@/lib/auth/config";
import { getCurrentSession, hasVerifiedContact, isAdminUser } from "@/lib/auth/session";
import { safeReturnTo } from "@/lib/auth/request";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const returnTo = safeReturnTo(params.returnTo ?? null);
  const session = await getCurrentSession();
  if (session && (!authConfig.requireVerifiedContact || hasVerifiedContact(session.user))) {
    redirect(session.user.isSuperAdmin ? "/super-admin" : isAdminUser(session.user) ? "/admin" : returnTo);
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to Holy Life"
      description="Use your registered email address or Bangladesh mobile number."
      footer={<p>New to Holy Life? <Link href={`/register?returnTo=${encodeURIComponent(returnTo)}`}>Create an account</Link></p>}
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      {params.success ? <AuthAlert type="success">{params.success}</AuthAlert> : null}
      <form action="/api/auth/login" className="auth-form" method="post">
        <input name="returnTo" type="hidden" value={returnTo} />
        <label className="auth-field">
          <span>Email or phone</span>
          <input autoComplete="username" maxLength={254} name="identifier" placeholder="name@example.com or 01XXXXXXXXX" required />
        </label>
        <label className="auth-field">
          <span>Password</span>
          <input autoComplete="current-password" maxLength={128} minLength={12} name="password" placeholder="Enter your password" required type="password" />
        </label>
        <div className="auth-form-row">
          <span className="auth-security-note">Secure, HttpOnly session</span>
          <Link href="/forgot-password">Forgot password?</Link>
        </div>
        <button className="public-primary-button auth-submit" type="submit">Sign in</button>
      </form>
    </AuthShell>
  );
}
