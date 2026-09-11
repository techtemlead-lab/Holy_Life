import { db } from "@/lib/db";
import { ClinicalError } from "@/lib/clinical/service";
import type { PrescriptionLibraryMutation } from "@/lib/clinical/validation";

export type PrescriptionFormLibrary = {
  medicines: Array<{
    id: string;
    name: string;
    genericName: string | null;
    strength: string | null;
    dosageForm: string | null;
    route: string | null;
  }>;
  medicineTemplates: Array<{
    id: string;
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
  }>;
  adviceTemplates: Array<{
    id: string;
    name: string;
    kind: "GENERAL" | "LIFESTYLE" | "DIET" | "EXERCISE";
    content: string;
  }>;
  investigationTemplates: Array<{
    id: string;
    name: string;
    content: string;
  }>;
};

export async function loadPrescriptionFormLibrary(): Promise<PrescriptionFormLibrary> {
  const [medicines, medicineTemplates, adviceTemplates, investigationTemplates] = await Promise.all([
    db.medicineCatalog.findMany({
      where: { isActive: true },
      orderBy: [{ name: "asc" }, { strength: "asc" }],
      select: {
        id: true,
        name: true,
        genericName: true,
        strength: true,
        dosageForm: true,
        route: true,
      },
      take: 500,
    }),
    db.prescriptionMedicineTemplate.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        medicineId: true,
        medicineName: true,
        genericName: true,
        strength: true,
        dose: true,
        route: true,
        frequency: true,
        duration: true,
        quantity: true,
        instructions: true,
      },
      take: 300,
    }),
    db.prescriptionAdviceTemplate.findMany({
      where: { isActive: true },
      orderBy: [{ kind: "asc" }, { name: "asc" }],
      select: { id: true, name: true, kind: true, content: true },
      take: 300,
    }),
    db.prescriptionInvestigationTemplate.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, content: true },
      take: 300,
    }),
  ]);

  return { medicines, medicineTemplates, adviceTemplates, investigationTemplates };
}

export async function loadPrescriptionLibraryAdmin() {
  return Promise.all([
    db.medicineCatalog.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: { _count: { select: { medicineTemplates: true } } },
      take: 500,
    }),
    db.prescriptionMedicineTemplate.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: { medicine: { select: { name: true, strength: true } } },
      take: 500,
    }),
    db.prescriptionAdviceTemplate.findMany({
      orderBy: [{ isActive: "desc" }, { kind: "asc" }, { name: "asc" }],
      take: 500,
    }),
    db.prescriptionInvestigationTemplate.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      take: 500,
    }),
  ]);
}

export async function savePrescriptionLibraryEntry(input: PrescriptionLibraryMutation) {
  if (input.action !== "create" && input.action !== "update") {
    throw new ClinicalError("Invalid prescription library save action.");
  }

  if (input.entity === "medicine") {
    const data = {
      name: input.name,
      genericName: input.genericName,
      strength: input.strength,
      dosageForm: input.dosageForm,
      route: input.route,
      notes: input.notes,
    };
    return input.action === "create"
      ? db.medicineCatalog.create({ data })
      : db.medicineCatalog.update({ where: { id: input.id! }, data });
  }

  if (input.entity === "medicine-template") {
    let medicine = null;
    if (input.medicineId) {
      medicine = await db.medicineCatalog.findUnique({ where: { id: input.medicineId } });
      if (!medicine) throw new ClinicalError("Selected medicine is no longer available.");
    }

    const data = {
      name: input.name,
      medicineId: medicine?.id ?? null,
      medicineName: input.medicineName || medicine?.name || "",
      genericName: input.genericName ?? medicine?.genericName ?? null,
      strength: input.strength ?? medicine?.strength ?? null,
      dose: input.dose,
      route: input.route ?? medicine?.route ?? null,
      frequency: input.frequency,
      duration: input.duration,
      quantity: input.quantity,
      instructions: input.instructions,
    };
    return input.action === "create"
      ? db.prescriptionMedicineTemplate.create({ data })
      : db.prescriptionMedicineTemplate.update({ where: { id: input.id! }, data });
  }

  if (input.entity === "advice-template") {
    const data = { name: input.name, kind: input.kind, content: input.content };
    return input.action === "create"
      ? db.prescriptionAdviceTemplate.create({ data })
      : db.prescriptionAdviceTemplate.update({ where: { id: input.id! }, data });
  }

  const data = { name: input.name, content: input.content };
  return input.action === "create"
    ? db.prescriptionInvestigationTemplate.create({ data })
    : db.prescriptionInvestigationTemplate.update({ where: { id: input.id! }, data });
}

export async function togglePrescriptionLibraryEntry(input: PrescriptionLibraryMutation) {
  if (input.action !== "toggle") throw new ClinicalError("Invalid toggle action.");

  if (input.entity === "medicine") {
    const row = await db.medicineCatalog.findUnique({ where: { id: input.id }, select: { isActive: true } });
    if (!row) throw new ClinicalError("Medicine entry was not found.");
    return db.medicineCatalog.update({ where: { id: input.id }, data: { isActive: !row.isActive } });
  }

  if (input.entity === "medicine-template") {
    const row = await db.prescriptionMedicineTemplate.findUnique({ where: { id: input.id }, select: { isActive: true } });
    if (!row) throw new ClinicalError("Medicine template was not found.");
    return db.prescriptionMedicineTemplate.update({ where: { id: input.id }, data: { isActive: !row.isActive } });
  }

  if (input.entity === "advice-template") {
    const row = await db.prescriptionAdviceTemplate.findUnique({ where: { id: input.id }, select: { isActive: true } });
    if (!row) throw new ClinicalError("Advice template was not found.");
    return db.prescriptionAdviceTemplate.update({ where: { id: input.id }, data: { isActive: !row.isActive } });
  }

  const row = await db.prescriptionInvestigationTemplate.findUnique({ where: { id: input.id }, select: { isActive: true } });
  if (!row) throw new ClinicalError("Investigation template was not found.");
  return db.prescriptionInvestigationTemplate.update({ where: { id: input.id }, data: { isActive: !row.isActive } });
}
