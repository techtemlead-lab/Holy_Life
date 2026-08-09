import { AuthRedirectForm } from "@/components/auth/auth-redirect-form";
import { AuthAlert, AuthShell, PasswordRequirements } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { hashOpaqueToken } from "@/lib/auth/crypto";
import { db } from "@/lib/db";

export default async function AdminInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string; success?: string }>;
}) {
  const params = await searchParams;
  const token = params.token ?? "";
  const invitation = token
    ? await db.adminInvitation.findUnique({
        where: { tokenHash: hashOpaqueToken(token) },
        include: { roles: { include: { role: true } } },
      })
    : null;
  const valid = Boolean(
    invitation &&
    !invitation.consumedAt &&
    !invitation.revokedAt &&
    invitation.expiresAt > new Date(),
  );

  return (
    <AuthShell
      description="Set a strong password to accept your Holy Life admin invitation. The invitation can only be used once."
      eyebrow="Admin invitation"
      title={valid ? `Welcome, ${invitation?.name}` : "Invitation unavailable"}
    >
      {params.error ? <AuthAlert type="error">{params.error}</AuthAlert> : null}
      {params.success ? <AuthAlert type="success">{params.success}</AuthAlert> : null}
      {!valid ? (
        <AuthAlert type="error">This invitation is invalid, expired, already used, or revoked. Contact the primary owner.</AuthAlert>
      ) : (
        <AuthRedirectForm action="/api/admin-invitation/accept" className="auth-form">
          <input name="token" type="hidden" value={token} />
          <div className="auth-alert auth-alert-info">
            <strong>{invitation?.email}</strong><br />
            Roles: {invitation?.roles.map(({ role, dataScope }) => `${role.name} (${dataScope})`).join(", ")}
          </div>
          <PasswordInput autoComplete="new-password" label="New password" name="password" />
          <PasswordInput autoComplete="new-password" label="Confirm password" name="confirmPassword" />
          <PasswordRequirements />
          <button className="ui-button ui-button-primary auth-submit" type="submit">Accept invitation</button>
        </AuthRedirectForm>
      )}
    </AuthShell>
  );
}
