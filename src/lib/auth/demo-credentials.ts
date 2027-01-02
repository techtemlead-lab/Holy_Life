export type DemoLoginSurface = "member" | "doctor" | "admin" | "super-admin";

export type DemoLoginAccount = {
  roleLabel: string;
  roleLabelBn: string;
  identifier: string;
  password: string;
  note: string;
  noteBn: string;
  inputName: "identifier" | "email";
};

export type DemoLoginEnv = Record<string, string | undefined>;

/**
 * Demo credential hints are strictly opt-in (fail-closed) and intended only for
 * local/Docker evaluation environments where DEMO_LOGIN_HINTS=true is explicitly set.
 */
export function demoLoginHintsEnabled(env: DemoLoginEnv = process.env): boolean {
  return env.DEMO_LOGIN_HINTS?.trim().toLowerCase() === "true";
}

export function getDemoLoginCredentials(
  surface: DemoLoginSurface,
  env: DemoLoginEnv = process.env,
): DemoLoginAccount[] {
  if (!demoLoginHintsEnabled(env)) {
    return [];
  }

  const accounts: DemoLoginAccount[] = [];

  if (surface === "member") {
    const identifier = env.INITIAL_MEMBER_EMAIL?.trim();
    const credential = env.INITIAL_MEMBER_PASSWORD?.trim();
    if (identifier && credential) {
      accounts.push({
        roleLabel: "Member",
        roleLabelBn: "মেম্বার",
        identifier,
        password: credential,
        note: "Member dashboard, appointments, orders & courses",
        noteBn: "মেম্বার ড্যাশবোর্ড, অ্যাপয়েন্টমেন্ট, অর্ডার ও কোর্স",
        inputName: "identifier",
      });
    }
    return accounts;
  }

  if (surface === "doctor") {
    const doctorId = env.INITIAL_DOCTOR_EMAIL?.trim();
    const doctorCredential = env.INITIAL_DOCTOR_PASSWORD?.trim();
    if (doctorId && doctorCredential) {
      accounts.push({
        roleLabel: "Doctor",
        roleLabelBn: "ডাক্তার (Doctor)",
        identifier: doctorId,
        password: doctorCredential,
        note: "Assigned patients, appointments & prescriptions",
        noteBn: "নির্ধারিত রোগী, অ্যাপয়েন্টমেন্ট ও প্রেসক্রিপশন",
        inputName: "identifier",
      });
    }
    return accounts;
  }

  if (surface === "admin") {
    const doctorId = env.INITIAL_DOCTOR_EMAIL?.trim();
    const doctorCredential = env.INITIAL_DOCTOR_PASSWORD?.trim();
    if (doctorId && doctorCredential) {
      accounts.push({
        roleLabel: "Doctor",
        roleLabelBn: "ডাক্তার (Doctor)",
        identifier: doctorId,
        password: doctorCredential,
        note: "Assigned patients, appointments & prescriptions",
        noteBn: "নির্ধারিত রোগী, অ্যাপয়েন্টমেন্ট ও প্রেসক্রিপশন",
        inputName: "identifier",
      });
    }

    const adminId = env.INITIAL_ADMIN_EMAIL?.trim();
    const adminCredential = env.INITIAL_ADMIN_PASSWORD?.trim();
    if (adminId && adminCredential) {
      accounts.push({
        roleLabel: "Operational Admin",
        roleLabelBn: "অপারেশনাল অ্যাডমিন",
        identifier: adminId,
        password: adminCredential,
        note: "Operations, staff modules & catalog management",
        noteBn: "অপারেশনস, স্টাফ মডিউল ও ক্যাটালগ ম্যানেজমেন্ট",
        inputName: "identifier",
      });
    }
    return accounts;
  }

  const ownerId = env.INITIAL_SUPER_ADMIN_EMAIL?.trim();
  const ownerCredential = env.INITIAL_SUPER_ADMIN_PASSWORD?.trim();
  if (ownerId && ownerCredential) {
    accounts.push({
      roleLabel: "Super Admin / Owner",
      roleLabelBn: "সুপার অ্যাডমিন / ওনার",
      identifier: ownerId,
      password: ownerCredential,
      note: "Full platform governance, RBAC & launch controls",
      noteBn: "সম্পূর্ণ প্ল্যাটফর্ম গভর্ন্যান্স, RBAC ও লঞ্চ কন্ট্রোল",
      inputName: "email",
    });
  }

  return accounts;
}
