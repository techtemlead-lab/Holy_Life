import { ButtonLink, PageHeader, SectionCard, StatusBadge, TabBar } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";

export default async function ProfilePage() {
  const session = await requireAuthenticatedSession("/dashboard/profile");
  const { user } = session;
  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Profile & security" }]}
        description="Review the identity and contact information connected to your Holy Life account."
        eyebrow="Account"
        title="Profile & security"
        actions={<ButtonLink href="/dashboard/profile/security" icon="shield">Security sessions</ButtonLink>}
      />
      <TabBar items={[
        { label: "Profile", href: "/dashboard/profile", active: true },
        { label: "Security & sessions", href: "/dashboard/profile/security" },
      ]} />
      <div className="content-grid content-grid-main profile-grid">
        <SectionCard title="Account information" description="Identity used across all three Holy Life departments.">
          <dl className="account-detail-list">
            <div><dt>Full name</dt><dd>{user.name}</dd></div>
            <div><dt>Email</dt><dd>{user.email ?? "Not added"} {user.email ? <StatusBadge tone={user.emailVerifiedAt ? "success" : "warning"}>{user.emailVerifiedAt ? "Verified" : "Not verified"}</StatusBadge> : null}{user.email && !user.emailVerifiedAt ? <ButtonLink href="/verify?channel=email&returnTo=/dashboard/profile" variant="quiet">Verify</ButtonLink> : null}</dd></div>
            <div><dt>Phone</dt><dd>{user.phone ?? "Not added"} {user.phone ? <StatusBadge tone={user.phoneVerifiedAt ? "success" : "warning"}>{user.phoneVerifiedAt ? "Verified" : "Not verified"}</StatusBadge> : null}{user.phone && !user.phoneVerifiedAt ? <ButtonLink href="/verify?channel=phone&returnTo=/dashboard/profile" variant="quiet">Verify</ButtonLink> : null}</dd></div>
            <div><dt>Account status</dt><dd><StatusBadge tone="success">{user.status}</StatusBadge></dd></div>
          </dl>
        </SectionCard>
        <SectionCard title="Access scope" description="Your current account roles.">
          <div className="role-chip-list">
            {user.isSuperAdmin ? <span>Super Admin</span> : null}
            {user.roles.map((role) => <span key={role.code}>{role.name}</span>)}
          </div>
          <div className="notice-box account-notice-box">
            <strong>One account, separated data</strong>
            <p>Your healthcare, course, and shopping information share the same identity but remain grouped by department.</p>
          </div>
        </SectionCard>
      </div>
    </>
  );
}
