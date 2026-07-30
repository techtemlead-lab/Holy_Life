import Link from "next/link";
import { AuthAlert, AuthShell } from "@/components/auth/auth-shell";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Reset your password"
      description="Enter the email address or mobile number connected to your account."
      footer={<p>Remembered your password? <Link href="/login">Return to sign in</Link></p>}
    >
      {params.success ? <AuthAlert type="success">{params.success}</AuthAlert> : null}
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      <form action="/api/auth/forgot-password" className="auth-form" method="post">
        <label className="auth-field">
          <span>Email or phone</span>
          <input autoComplete="username" maxLength={254} name="identifier" placeholder="name@example.com or 01XXXXXXXXX" required />
        </label>
        <button className="public-primary-button auth-submit" type="submit">Send reset instructions</button>
      </form>
    </AuthShell>
  );
}
