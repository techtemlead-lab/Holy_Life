import Link from "next/link";
import { AuthAlert, AuthShell, PasswordRequirements } from "@/components/auth/auth-shell";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthShell
      eyebrow="Choose a new password"
      title="Secure your account"
      description="Use the secure link or enter the 6-digit code. Updating the password revokes every existing session."
      footer={<p>Reset link or code expired? <Link href="/forgot-password">Request a new one</Link></p>}
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      {!params.token ? <AuthAlert type="info">Enter the same email or phone number used when requesting the reset code.</AuthAlert> : null}
      <form action="/api/auth/reset-password" className="auth-form" method="post">
        {params.token ? (
          <input name="token" type="hidden" value={params.token} />
        ) : (
          <div className="auth-field-grid">
            <label className="auth-field">
              <span>Email or phone</span>
              <input autoComplete="username" maxLength={254} name="identifier" placeholder="name@example.com or 01XXXXXXXXX" required />
            </label>
            <label className="auth-field">
              <span>6-digit reset code</span>
              <input autoComplete="one-time-code" inputMode="numeric" maxLength={6} minLength={6} name="code" pattern="[0-9]{6}" placeholder="000000" required />
            </label>
          </div>
        )}
        <label className="auth-field">
          <span>New password</span>
          <input autoComplete="new-password" maxLength={128} minLength={12} name="password" required type="password" />
        </label>
        <label className="auth-field">
          <span>Confirm new password</span>
          <input autoComplete="new-password" maxLength={128} minLength={12} name="confirmPassword" required type="password" />
        </label>
        <PasswordRequirements />
        <button className="public-primary-button auth-submit" type="submit">Update password</button>
      </form>
    </AuthShell>
  );
}
