export class MemberHealthValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MemberHealthValidationError";
  }
}

export type MemberHealthUpdateInput = {
  heightCm: number | null;
  weightKg: number | null;
  systolicMmHg: number | null;
  diastolicMmHg: number | null;
  bloodGlucoseMgDl: number | null;
  notes: string | null;
};

function text(value: FormDataEntryValue | null, maxLength: number, field: string): string {
  const result = String(value ?? "").trim().replace(/\r\n/g, "\n");
  if (result.length > maxLength) {
    throw new MemberHealthValidationError(`${field} exceeds the ${maxLength}-character limit.`);
  }
  return result;
}

function optionalNumber(
  form: FormData,
  key: string,
  label: string,
  min: number,
  max: number,
  integer = false,
): number | null {
  const raw = text(form.get(key), 32, label);
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new MemberHealthValidationError(`${label} must be between ${min} and ${max}.`);
  }
  if (integer && !Number.isInteger(value)) {
    throw new MemberHealthValidationError(`${label} must be a whole number.`);
  }
  return integer ? value : Math.round(value * 100) / 100;
}

export function readMemberHealthUpdateForm(form: FormData): MemberHealthUpdateInput {
  const heightCm = optionalNumber(form, "heightCm", "Height", 20, 300);
  const weightKg = optionalNumber(form, "weightKg", "Weight", 0.5, 500);
  const systolicMmHg = optionalNumber(form, "systolicMmHg", "Systolic blood pressure", 40, 300, true);
  const diastolicMmHg = optionalNumber(form, "diastolicMmHg", "Diastolic blood pressure", 20, 250, true);
  const bloodGlucoseMgDl = optionalNumber(form, "bloodGlucoseMgDl", "Blood glucose", 1, 2000);
  const notes = text(form.get("notes"), 1000, "Notes") || null;

  if ((systolicMmHg === null) !== (diastolicMmHg === null)) {
    throw new MemberHealthValidationError("Enter both systolic and diastolic blood pressure values.");
  }
  if (systolicMmHg !== null && diastolicMmHg !== null && systolicMmHg <= diastolicMmHg) {
    throw new MemberHealthValidationError("Systolic blood pressure must be higher than diastolic blood pressure.");
  }

  if (
    heightCm === null &&
    weightKg === null &&
    systolicMmHg === null &&
    diastolicMmHg === null &&
    bloodGlucoseMgDl === null
  ) {
    throw new MemberHealthValidationError("Enter at least one health measurement.");
  }

  return {
    heightCm,
    weightKg,
    systolicMmHg,
    diastolicMmHg,
    bloodGlucoseMgDl,
    notes,
  };
}
