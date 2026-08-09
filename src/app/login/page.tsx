import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthRedirectForm } from "@/components/auth/auth-redirect-form";
import { AuthAlert, AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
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
      footer={<p>New to Holy Life? <Link href={`/register?returnTo=${encodeURIComponent(returnTo)}`}>Create an account</Link> · <Link href="/super-admin">Super Admin sign in</Link></p>}
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      {params.success ? <AuthAlert type="success">{params.success}</AuthAlert> : null}
      <AuthRedirectForm action="/api/auth/login" className="auth-form">
        <input name="returnTo" type="hidden" value={returnTo} />
        <label className="auth-field">
          <span>Email or phone</span>
          <input autoComplete="username" maxLength={254} name="identifier" placeholder="name@example.com or 01XXXXXXXXX" required />
        </label>
        <PasswordInput autoComplete="current-password" label="Password" name="password" placeholder="Enter your password" />
        <div className="auth-form-row">
          <span className="auth-security-note">Secure, HttpOnly session</span>
          <Link href="/forgot-password">Forgot password?</Link>
        </div>
        <button className="public-primary-button auth-submit" type="submit">Sign in</button>
      </AuthRedirectForm>
    </AuthShell>
  );
}
