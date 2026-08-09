import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthRedirectForm } from "@/components/auth/auth-redirect-form";
import { AuthAlert, AuthShell, PasswordRequirements } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { getCurrentSession } from "@/lib/auth/session";
import { safeReturnTo } from "@/lib/auth/request";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const returnTo = safeReturnTo(params.returnTo ?? null);
  const session = await getCurrentSession();
  if (session) redirect("/dashboard");

  return (
    <AuthShell
      eyebrow="Create your account"
      title="Join Holy Life"
      description="One account gives you access to healthcare, learning, and shopping."
      footer={<p>Already registered? <Link href={`/login?returnTo=${encodeURIComponent(returnTo)}`}>Sign in</Link></p>}
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      <AuthRedirectForm action="/api/auth/register" className="auth-form">
        <input name="returnTo" type="hidden" value={returnTo} />
        <label className="auth-field">
          <span>Full name</span>
          <input autoComplete="name" maxLength={100} minLength={2} name="name" placeholder="Your full name" required />
        </label>
        <div className="auth-field-grid">
          <label className="auth-field">
            <span>Email address</span>
            <input autoComplete="email" maxLength={254} name="email" placeholder="name@example.com" type="email" />
          </label>
          <label className="auth-field">
            <span>Mobile number</span>
            <input autoComplete="tel" inputMode="tel" maxLength={14} name="phone" placeholder="01XXXXXXXXX" />
          </label>
        </div>
        <p className="auth-field-help">Enter at least one contact method. Email is preferred for account recovery.</p>
        <div className="auth-field-grid">
          <PasswordInput autoComplete="new-password" label="Password" name="password" />
          <PasswordInput autoComplete="new-password" label="Confirm password" name="confirmPassword" />
        </div>
        <PasswordRequirements />
        <button className="public-primary-button auth-submit" type="submit">Create account</button>
      </AuthRedirectForm>
    </AuthShell>
  );
}
