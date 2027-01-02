import { isDateInput } from "@/lib/appointments/time";
import {
  normalizePrescriptionTemplate,
  type PrescriptionTemplateKey,
} from "@/lib/clinical/prescription-templates";

export class ClinicalValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClinicalValidationError";
  }
}

export type ClinicalConditionStatusInput = "UNKNOWN" | "NO" | "YES" | "CONTROLLED";

export type ClinicalProfileInput = {
  chronicConditions: string | null;
  currentMedications: string | null;
  pastMedicalHistory: string | null;
  surgicalHistory: string | null;
  familyHistory: string | null;
  socialHistory: string | null;
  clinicalNotes: string | null;
  diabetesStatus: ClinicalConditionStatusInput;
  hypertensionStatus: ClinicalConditionStatusInput;
};

export type EncounterInput = {
  symptoms: string | null;
  diagnosis: string | null;
  clinicalNotes: string | null;
  advice: string | null;
  followUpDate: string | null;
};

export type VitalInput = {
  appointmentId: string | null;
  heightCm: number | null;
  weightKg: number | null;
  temperatureC: number | null;
  pulseBpm: number | null;
  systolicMmHg: number | null;
  diastolicMmHg: number | null;
  respiratoryRate: number | null;
  oxygenSaturation: number | null;
  bloodGlucoseMgDl: number | null;
  notes: string | null;
};

export type PrescriptionItemInput = {
  medicineName: string;
  genericName: string | null;
  strength: string | null;
  dose: string;
  route: string | null;
  frequency: string;
  duration: string;
  quantity: string | null;
  instructions: string | null;
};

export type PrescriptionInput = EncounterInput & {
  appointmentId: string;
  lifestyleAdvice: string | null;
  dietAdvice: string | null;
  exerciseAdvice: string | null;
  investigationAdvice: string | null;
  templateKey?: PrescriptionTemplateKey;
  items: PrescriptionItemInput[];
};

function enforceLength(value: string, maxLength: number, field = "Input"): string {
  if (value.length > maxLength) throw new ClinicalValidationError(`${field} exceeds the ${maxLength}-character limit.`);
  return value;
}

function single(value: FormDataEntryValue | null, maxLength: number, field = "Input"): string {
  return enforceLength(String(value ?? "").trim().replace(/\s+/g, " "), maxLength, field);
}

function multiline(value: FormDataEntryValue | null, maxLength: number, field = "Input"): string {
  return enforceLength(String(value ?? "").trim().replace(/\r\n/g, "\n"), maxLength, field);
}

function optionalText(value: FormDataEntryValue | null, maxLength: number): string | null {
  return multiline(value, maxLength) || null;
}

function optionalNumber(form: FormData, key: string, min: number, max: number): number | null {
  const raw = single(form.get(key), 32);
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new ClinicalValidationError(`${key} is outside the accepted input range.`);
  }
  return Math.round(value * 100) / 100;
}

function optionalInteger(form: FormData, key: string, min: number, max: number): number | null {
  const value = optionalNumber(form, key, min, max);
  if (value === null) return null;
  if (!Number.isInteger(value)) throw new ClinicalValidationError(`${key} must be a whole number.`);
  return value;
}

function conditionStatus(form: FormData, key: string): ClinicalConditionStatusInput {
  const value = single(form.get(key), 20).toUpperCase();
  if (!value) return "UNKNOWN";
  if (value === "UNKNOWN" || value === "NO" || value === "YES" || value === "CONTROLLED") return value;
  throw new ClinicalValidationError(`${key} is invalid.`);
}

export function readClinicalProfileForm(form: FormData): ClinicalProfileInput {
  return {
    chronicConditions: optionalText(form.get("chronicConditions"), 5000),
    currentMedications: optionalText(form.get("currentMedications"), 5000),
    pastMedicalHistory: optionalText(form.get("pastMedicalHistory"), 8000),
    surgicalHistory: optionalText(form.get("surgicalHistory"), 5000),
    familyHistory: optionalText(form.get("familyHistory"), 5000),
    socialHistory: optionalText(form.get("socialHistory"), 5000),
    clinicalNotes: optionalText(form.get("clinicalNotes"), 8000),
    diabetesStatus: conditionStatus(form, "diabetesStatus"),
    hypertensionStatus: conditionStatus(form, "hypertensionStatus"),
  };
}

export function readEncounterForm(form: FormData): EncounterInput {
  const followUpRaw = single(form.get("followUpDate"), 10);
  if (followUpRaw && !isDateInput(followUpRaw)) throw new ClinicalValidationError("Follow-up date is invalid.");
  return {
    symptoms: optionalText(form.get("symptoms"), 8000),
    diagnosis: optionalText(form.get("diagnosis"), 8000),
    clinicalNotes: optionalText(form.get("clinicalNotes"), 12000),
    advice: optionalText(form.get("advice"), 8000),
    followUpDate: followUpRaw || null,
  };
}

export function readVitalForm(form: FormData): VitalInput {
  const appointmentId = single(form.get("appointmentId"), 100) || null;
  const result: VitalInput = {
    appointmentId,
    heightCm: optionalNumber(form, "heightCm", 20, 300),
    weightKg: optionalNumber(form, "weightKg", 0.5, 500),
    temperatureC: optionalNumber(form, "temperatureC", 25, 50),
    pulseBpm: optionalInteger(form, "pulseBpm", 10, 300),
    systolicMmHg: optionalInteger(form, "systolicMmHg", 20, 300),
    diastolicMmHg: optionalInteger(form, "diastolicMmHg", 20, 250),
    respiratoryRate: optionalInteger(form, "respiratoryRate", 1, 100),
    oxygenSaturation: optionalInteger(form, "oxygenSaturation", 0, 100),
    bloodGlucoseMgDl: optionalNumber(form, "bloodGlucoseMgDl", 1, 2000),
    notes: optionalText(form.get("notes"), 3000),
  };
  const measurements = Object.entries(result).filter(([key, value]) => !["appointmentId", "notes"].includes(key) && value !== null);
  if (measurements.length === 0 && !result.notes) throw new ClinicalValidationError("Enter at least one vital measurement or note.");
  return result;
}

function fieldArray(form: FormData, key: string, maxLength: number): string[] {
  return form.getAll(key).map((value) => single(value, maxLength));
}

export function readPrescriptionItems(form: FormData): PrescriptionItemInput[] {
  const medicineNames = fieldArray(form, "medicineName", 160);
  const genericNames = fieldArray(form, "genericName", 160);
  const strengths = fieldArray(form, "strength", 80);
  const doses = fieldArray(form, "dose", 120);
  const routes = fieldArray(form, "route", 80);
  const frequencies = fieldArray(form, "frequency", 160);
  const durations = fieldArray(form, "duration", 120);
  const quantities = fieldArray(form, "quantity", 80);
  const instructions = form.getAll("instructions").map((value) => multiline(value, 1000));
  const count = Math.max(medicineNames.length, doses.length, frequencies.length, durations.length);
  const items: PrescriptionItemInput[] = [];

  for (let index = 0; index < count; index += 1) {
    const medicineName = medicineNames[index] ?? "";
    const dose = doses[index] ?? "";
    const frequency = frequencies[index] ?? "";
    const duration = durations[index] ?? "";
    if (!medicineName && !dose && !frequency && !duration) continue;
    if (medicineName.length < 2 || !dose || !frequency || !duration) {
      throw new ClinicalValidationError(`Medicine row ${index + 1} requires medicine, dose, frequency, and duration.`);
    }
    items.push({
      medicineName,
      genericName: genericNames[index] || null,
      strength: strengths[index] || null,
      dose,
      route: routes[index] || null,
      frequency,
      duration,
      quantity: quantities[index] || null,
      instructions: instructions[index] || null,
    });
  }

  if (items.length === 0) throw new ClinicalValidationError("Add at least one medicine.");
  if (items.length > 12) throw new ClinicalValidationError("A prescription can contain at most 12 medicine rows.");
  return items;
}

export function readPrescriptionForm(form: FormData): PrescriptionInput {
  const appointmentId = single(form.get("appointmentId"), 100);
  if (!appointmentId) throw new ClinicalValidationError("Select an appointment.");
  return {
    appointmentId,
    ...readEncounterForm(form),
    lifestyleAdvice: optionalText(form.get("lifestyleAdvice"), 8000),
    dietAdvice: optionalText(form.get("dietAdvice"), 8000),
    exerciseAdvice: optionalText(form.get("exerciseAdvice"), 8000),
    investigationAdvice: optionalText(form.get("investigationAdvice"), 8000),
    templateKey: normalizePrescriptionTemplate(single(form.get("templateKey"), 40)),
    items: readPrescriptionItems(form),
  };
}

export function readVoidReason(form: FormData): string {
  const reason = multiline(form.get("voidReason"), 1000);
  if (reason.length < 5) throw new ClinicalValidationError("Enter a clear reason before voiding a signed prescription.");
  return reason;
}

export type PrescriptionAdviceTemplateKindInput = "GENERAL" | "LIFESTYLE" | "DIET" | "EXERCISE";

type PrescriptionLibraryAction = "create" | "update";

type PrescriptionLibraryUpsertBase = {
  action: PrescriptionLibraryAction;
  id: string | null;
};

export type PrescriptionLibraryMutation =
  | (PrescriptionLibraryUpsertBase & {
      entity: "medicine";
      name: string;
      genericName: string | null;
      strength: string | null;
      dosageForm: string | null;
      route: string | null;
      notes: string | null;
    })
  | (PrescriptionLibraryUpsertBase & {
      entity: "medicine-template";
      name: string;
      medicineId: string | null;
      medicineName: string;
      genericName: string | null;
      strength: string | null;
      dose: string;
      route: string | null;
      frequency: string;
      duration: string;
      quantity: string | null;
      instructions: string | null;
    })
  | (PrescriptionLibraryUpsertBase & {
      entity: "advice-template";
      name: string;
      kind: PrescriptionAdviceTemplateKindInput;
      content: string;
    })
  | (PrescriptionLibraryUpsertBase & {
      entity: "investigation-template";
      name: string;
      content: string;
    })
  | {
      action: "toggle";
      entity: "medicine" | "medicine-template" | "advice-template" | "investigation-template";
      id: string;
    };

function requiredLibraryText(form: FormData, key: string, maxLength: number, label: string): string {
  const value = multiline(form.get(key), maxLength, label);
  if (!value) throw new ClinicalValidationError(`${label} is required.`);
  return value;
}

function libraryEntity(form: FormData): PrescriptionLibraryMutation["entity"] {
  const value = single(form.get("entity"), 40, "Library entity");
  if (value === "medicine" || value === "medicine-template" || value === "advice-template" || value === "investigation-template") {
    return value;
  }
  throw new ClinicalValidationError("Prescription library entity is invalid.");
}

function adviceTemplateKind(form: FormData): PrescriptionAdviceTemplateKindInput {
  const value = single(form.get("kind"), 20, "Advice template kind").toUpperCase();
  if (value === "GENERAL" || value === "LIFESTYLE" || value === "DIET" || value === "EXERCISE") return value;
  throw new ClinicalValidationError("Advice template kind is invalid.");
}

export function readPrescriptionLibraryMutation(form: FormData): PrescriptionLibraryMutation {
  const action = single(form.get("action"), 20, "Library action");
  const entity = libraryEntity(form);

  if (action === "toggle") {
    const id = single(form.get("id"), 100, "Library entry");
    if (!id) throw new ClinicalValidationError("Library entry is required.");
    return { action: "toggle", entity, id };
  }

  if (action !== "create" && action !== "update") {
    throw new ClinicalValidationError("Prescription library action is invalid.");
  }

  const id = action === "update" ? single(form.get("id"), 100, "Library entry") : null;
  if (action === "update" && !id) throw new ClinicalValidationError("Library entry is required for update.");

  if (entity === "medicine") {
    return {
      action,
      id,
      entity,
      name: requiredLibraryText(form, "name", 160, "Medicine name"),
      genericName: optionalText(form.get("genericName"), 160),
      strength: optionalText(form.get("strength"), 80),
      dosageForm: optionalText(form.get("dosageForm"), 80),
      route: optionalText(form.get("route"), 80),
      notes: optionalText(form.get("notes"), 1000),
    };
  }

  if (entity === "medicine-template") {
    const medicineName = optionalText(form.get("medicineName"), 160) ?? "";
    const medicineId = single(form.get("medicineId"), 100, "Medicine") || null;
    if (!medicineId && medicineName.length < 2) {
      throw new ClinicalValidationError("Choose a medicine or enter a medicine name for the template.");
    }
    return {
      action,
      id,
      entity,
      name: requiredLibraryText(form, "name", 160, "Template name"),
      medicineId,
      medicineName,
      genericName: optionalText(form.get("genericName"), 160),
      strength: optionalText(form.get("strength"), 80),
      dose: requiredLibraryText(form, "dose", 120, "Dose"),
      route: optionalText(form.get("route"), 80),
      frequency: requiredLibraryText(form, "frequency", 160, "Frequency"),
      duration: requiredLibraryText(form, "duration", 120, "Duration"),
      quantity: optionalText(form.get("quantity"), 80),
      instructions: optionalText(form.get("instructions"), 1000),
    };
  }

  if (entity === "advice-template") {
    return {
      action,
      id,
      entity,
      name: requiredLibraryText(form, "name", 160, "Template name"),
      kind: adviceTemplateKind(form),
      content: requiredLibraryText(form, "content", 8000, "Advice template content"),
    };
  }

  return {
    action,
    id,
    entity,
    name: requiredLibraryText(form, "name", 160, "Template name"),
    content: requiredLibraryText(form, "content", 8000, "Investigation template content"),
  };
}

export function readRepeatPrescriptionForm(form: FormData): { appointmentId: string } {
  const appointmentId = single(form.get("appointmentId"), 100, "Appointment");
  if (!appointmentId) throw new ClinicalValidationError("Select the new appointment for the repeat prescription.");
  return { appointmentId };
}
