export const PATIENT_CHART_TABS = ["prescription", "profile", "vitals", "history"] as const;
export type PatientChartTab = (typeof PATIENT_CHART_TABS)[number];

export const ALLOWED_BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export const ALLOWED_GENDERS = ["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"] as const;

export type PatientBloodGroup = (typeof ALLOWED_BLOOD_GROUPS)[number];
export type PatientGenderValue = (typeof ALLOWED_GENDERS)[number];

export class PatientProfileValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PatientProfileValidationError";
  }
}

export function resolveInitialPatientTab(input: {
  tab?: string;
  success?: string;
  error?: string;
}): PatientChartTab {
  if (input.tab && (PATIENT_CHART_TABS as readonly string[]).includes(input.tab)) {
    return input.tab as PatientChartTab;
  }
  const message = `${input.success ?? ""} ${input.error ?? ""}`.toLowerCase();
  if (message.includes("vital")) return "vitals";
  if (message.includes("clinical") || message.includes("profile") || message.includes("patient")) {
    return "profile";
  }
  if (message.includes("visit") || message.includes("history")) return "history";
  return "prescription";
}

function optionalTrimmed(form: FormData, key: string, maxLength: number, label: string): string | null {
  const raw = String(form.get(key) ?? "").trim();
  if (!raw) return null;
  if (raw.length > maxLength) {
    throw new PatientProfileValidationError(`${label} must be ${maxLength} characters or fewer.`);
  }
  return raw;
}

function parseUtcDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new PatientProfileValidationError("Date of birth must be a valid YYYY-MM-DD date.");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new PatientProfileValidationError("Date of birth is not a valid calendar date.");
  }
  const today = new Date();
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  if (parsed.getTime() > todayUtc) {
    throw new PatientProfileValidationError("Date of birth cannot be in the future.");
  }
  return parsed;
}

export type NormalizedPatientProfileUpdate = {
  name: string;
  phone: string;
  email: string | null;
  gender: PatientGenderValue | null;
  dateOfBirth: Date | null;
  bloodGroup: PatientBloodGroup | null;
  allergies: string | null;
  address: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
};

export function normalizePatientProfileUpdate(form: FormData): NormalizedPatientProfileUpdate {
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 160) {
    throw new PatientProfileValidationError("Patient name must be between 2 and 160 characters.");
  }

  const phone = String(form.get("phone") ?? "").trim();
  if (phone.length < 6 || phone.length > 40) {
    throw new PatientProfileValidationError("Phone number must be between 6 and 40 characters.");
  }

  const emailRaw = optionalTrimmed(form, "email", 254, "Email");
  const email = emailRaw ? emailRaw.toLowerCase() : null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new PatientProfileValidationError("Enter a valid email address.");
  }

  const genderRaw = String(form.get("gender") ?? "").trim().toUpperCase();
  let gender: PatientGenderValue | null = null;
  if (genderRaw) {
    if (!(ALLOWED_GENDERS as readonly string[]).includes(genderRaw)) {
      throw new PatientProfileValidationError("Select a valid gender option.");
    }
    gender = genderRaw as PatientGenderValue;
  }

  const dobRaw = String(form.get("dateOfBirth") ?? "").trim();
  const dateOfBirth = dobRaw ? parseUtcDateOnly(dobRaw) : null;

  const bloodRaw = String(form.get("bloodGroup") ?? "").trim().toUpperCase();
  let bloodGroup: PatientBloodGroup | null = null;
  if (bloodRaw) {
    if (!(ALLOWED_BLOOD_GROUPS as readonly string[]).includes(bloodRaw)) {
      throw new PatientProfileValidationError("Select a valid blood group.");
    }
    bloodGroup = bloodRaw as PatientBloodGroup;
  }

  const allergies = optionalTrimmed(form, "allergies", 500, "Allergies");
  const address = optionalTrimmed(form, "address", 400, "Address");
  const emergencyContactName = optionalTrimmed(form, "emergencyContactName", 120, "Emergency contact name");
  const emergencyContactPhone = optionalTrimmed(form, "emergencyContactPhone", 40, "Emergency contact phone");

  return {
    name,
    phone,
    email,
    gender,
    dateOfBirth,
    bloodGroup,
    allergies,
    address,
    emergencyContactName,
    emergencyContactPhone,
  };
}
