import { ButtonLink, PageHeader, ProgressBar, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { dashboardProfile } from "@/lib/dashboard/queries";
import { profileCompletion } from "@/lib/dashboard/status";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const query = await searchParams;
  const session = await requireAuthenticatedSession("/dashboard/profile");
  const profile = await dashboardProfile(session.user.id);
  if (!profile) return null;

  const completion = profileCompletion({
    name: profile.name,
    email: profile.email,
    phone: profile.phone ?? profile.patientProfile?.phone,
    bloodGroup: profile.patientProfile?.bloodGroup,
    dateOfBirth: profile.patientProfile?.dateOfBirth,
    emergencyContactPhone: profile.patientProfile?.emergencyContactPhone,
    address: profile.patientProfile?.address,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Profile" }]}
        description="Maintain one reusable identity for healthcare, shopping, and learning workflows."
        eyebrow="Account"
        title="Profile & health details"
        actions={<ButtonLink href="/dashboard/profile/security" icon="shield">Security sessions</ButtonLink>}
      />
      {query.success ? <div className="panel-inline-alert panel-inline-alert-success">{query.success}</div> : null}
      {query.error ? <div className="panel-inline-alert panel-inline-alert-error">{query.error}</div> : null}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]">
        <div className="min-w-0 space-y-6">
          <SectionCard title="Account identity" description="Email and phone changes continue to use the verified authentication workflow.">
            <dl className="divide-y divide-border/70 text-sm">
              <div className="grid grid-cols-1 gap-1 py-3 first:pt-0 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-center"><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Full name</dt><dd className="font-semibold text-foreground">{profile.name}</dd></div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-center"><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Email</dt><dd className="flex flex-wrap items-center gap-2 font-medium text-foreground"><span>{profile.email ?? "Not added"}</span> {profile.email ? <StatusBadge tone={profile.emailVerifiedAt ? "success" : "warning"}>{profile.emailVerifiedAt ? "Verified" : "Not verified"}</StatusBadge> : null}{profile.email && !profile.emailVerifiedAt ? <ButtonLink href="/verify?channel=email&returnTo=/dashboard/profile" variant="quiet">Verify</ButtonLink> : null}</dd></div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-center"><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Account phone</dt><dd className="flex flex-wrap items-center gap-2 font-medium text-foreground"><span>{profile.phone ?? "Not added"}</span> {profile.phone ? <StatusBadge tone={profile.phoneVerifiedAt ? "success" : "warning"}>{profile.phoneVerifiedAt ? "Verified" : "Not verified"}</StatusBadge> : null}{profile.phone && !profile.phoneVerifiedAt ? <ButtonLink href="/verify?channel=phone&returnTo=/dashboard/profile" variant="quiet">Verify</ButtonLink> : null}</dd></div>
              <div className="grid grid-cols-1 gap-1 py-3 last:pb-0 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-center"><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Account status</dt><dd><StatusBadge tone="success">{profile.status}</StatusBadge></dd></div>
            </dl>
          </SectionCard>

          <SectionCard title="Reusable profile" description="These details prefill healthcare and support workflows.">
            <form action="/api/dashboard/profile" className="panel-form space-y-4" method="post">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label>Full name<input defaultValue={profile.name} maxLength={120} name="name" required /></label>
                <label>Patient phone<input defaultValue={profile.patientProfile?.phone ?? profile.phone ?? ""} inputMode="tel" maxLength={30} name="patientPhone" required /></label>
                <label>Gender<select defaultValue={profile.patientProfile?.gender ?? ""} name="gender"><option value="">Prefer not to add</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option><option value="PREFER_NOT_TO_SAY">Prefer not to say</option></select></label>
                <label>Date of birth<input defaultValue={profile.patientProfile?.dateOfBirth?.toISOString().slice(0, 10) ?? ""} name="dateOfBirth" type="date" /></label>
                <label>Blood group<input defaultValue={profile.patientProfile?.bloodGroup ?? ""} maxLength={10} name="bloodGroup" placeholder="Example: B+" /></label>
                <label>Emergency contact name<input defaultValue={profile.patientProfile?.emergencyContactName ?? ""} maxLength={120} name="emergencyContactName" /></label>
                <label>Emergency contact phone<input defaultValue={profile.patientProfile?.emergencyContactPhone ?? ""} inputMode="tel" maxLength={30} name="emergencyContactPhone" /></label>
              </div>
              <label>Primary address<textarea defaultValue={profile.patientProfile?.address ?? ""} maxLength={500} name="address" rows={3} /></label>
              <label>Allergies or important notes<textarea defaultValue={profile.patientProfile?.allergies ?? ""} maxLength={1000} name="allergies" rows={3} /></label>
              <button className="ui-button ui-button-primary" type="submit">Save profile</button>
            </form>
          </SectionCard>
        </div>

        <div className="min-w-0 space-y-6">
          <SectionCard title="Profile readiness" description="Completion is calculated from reusable account and health fields.">
            <div className="space-y-3">
              <ProgressBar label="Profile completion" value={completion} />
              <p className="text-xs leading-relaxed text-muted-foreground">A complete profile reduces repeated data entry for appointments and delivery addresses.</p>
            </div>
          </SectionCard>
          <SectionCard title="Access scope" description="Your current account roles.">
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {profile.isSuperAdmin ? <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">Super Admin</span> : null}
                {session.user.roles.map((role) => <span className="inline-flex items-center rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground" key={role.code}>{role.name}</span>)}
              </div>
              <div className="rounded-xl border border-emerald-700/15 bg-emerald-50/50 p-4 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/25">
                <strong className="block font-semibold text-foreground">One account, separated data</strong>
                <p className="mt-1 leading-relaxed text-muted-foreground">Your healthcare, course, and shopping information share the same identity but remain grouped by department.</p>
              </div>
            </div>
          </SectionCard>
          <SectionCard title="Address book" description="Save multiple delivery addresses and choose one default.">
            <ButtonLink href="/dashboard/profile/addresses" icon="home" variant="secondary">Manage addresses</ButtonLink>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
