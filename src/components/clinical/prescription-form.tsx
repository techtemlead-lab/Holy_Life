"use client";

import { useRef, useState } from "react";
import type { PrescriptionItem } from "@/generated/prisma/client";
import type { PrescriptionFormLibrary } from "@/lib/clinical/prescription-library";

const MAX_MEDICINES = 12;

const EMPTY_LIBRARY: PrescriptionFormLibrary = {
  medicines: [],
  medicineTemplates: [],
  adviceTemplates: [],
  investigationTemplates: [],
};

type MedicineRow = {
  key: string;
  medicineName: string;
  genericName: string;
  strength: string;
  dose: string;
  route: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
};

function rowFromItem(item: PrescriptionItem, index: number): MedicineRow {
  return {
    key: item.id || `existing-${index}`,
    medicineName: item.medicineName,
    genericName: item.genericName ?? "",
    strength: item.strength ?? "",
    dose: item.dose,
    route: item.route ?? "",
    frequency: item.frequency,
    duration: item.duration,
    quantity: item.quantity ?? "",
    instructions: item.instructions ?? "",
  };
}

function emptyRow(key: string): MedicineRow {
  return {
    key,
    medicineName: "",
    genericName: "",
    strength: "",
    dose: "",
    route: "",
    frequency: "",
    duration: "",
    quantity: "",
    instructions: "",
  };
}

function isEmptyMedicine(row: MedicineRow): boolean {
  return Object.entries(row).every(([key, value]) => key === "key" || value === "");
}

function appendTemplateText(current: string, content: string): string {
  const next = content.trim();
  if (!next) return current;
  if (!current.trim()) return next;
  if (current.includes(next)) return current;
  return `${current.trim()}\n${next}`;
}

export function PrescriptionFormFields({
  appointmentId,
  diagnosis,
  notes,
  advice,
  lifestyleAdvice,
  dietAdvice,
  exerciseAdvice,
  investigationAdvice,
  followUpDate,
  items = [],
  library = EMPTY_LIBRARY,
}: {
  appointmentId: string;
  diagnosis?: string | null;
  notes?: string | null;
  advice?: string | null;
  lifestyleAdvice?: string | null;
  dietAdvice?: string | null;
  exerciseAdvice?: string | null;
  investigationAdvice?: string | null;
  followUpDate?: string | null;
  items?: PrescriptionItem[];
  library?: PrescriptionFormLibrary;
}) {
  const nextRowId = useRef(items.length + 1);
  const [rows, setRows] = useState<MedicineRow[]>(() =>
    items.length ? items.map(rowFromItem) : [emptyRow("new-1")],
  );
  const [medicineTemplateId, setMedicineTemplateId] = useState("");
  const [generalAdvice, setGeneralAdvice] = useState(advice ?? "");
  const [lifestyle, setLifestyle] = useState(lifestyleAdvice ?? "");
  const [diet, setDiet] = useState(dietAdvice ?? "");
  const [exercise, setExercise] = useState(exerciseAdvice ?? "");
  const [investigations, setInvestigations] = useState(investigationAdvice ?? "");

  function nextKey(): string {
    const key = `new-${nextRowId.current}`;
    nextRowId.current += 1;
    return key;
  }

  function updateMedicine(key: string, patch: Partial<MedicineRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function addMedicine() {
    setRows((current) => (current.length >= MAX_MEDICINES ? current : [...current, emptyRow(nextKey())]));
  }

  function removeMedicine(key: string) {
    setRows((current) => (current.length > 1 ? current.filter((row) => row.key !== key) : current));
  }

  function applyMedicineCatalog(key: string, medicineId: string) {
    const medicine = library.medicines.find((item) => item.id === medicineId);
    if (!medicine) return;
    updateMedicine(key, {
      medicineName: medicine.name,
      genericName: medicine.genericName ?? "",
      strength: medicine.strength ?? "",
      route: medicine.route ?? "",
    });
  }

  function addMedicineTemplate() {
    const template = library.medicineTemplates.find((item) => item.id === medicineTemplateId);
    if (!template) return;

    const templateRow: MedicineRow = {
      key: nextKey(),
      medicineName: template.medicineName,
      genericName: template.genericName ?? "",
      strength: template.strength ?? "",
      dose: template.dose,
      route: template.route ?? "",
      frequency: template.frequency,
      duration: template.duration,
      quantity: template.quantity ?? "",
      instructions: template.instructions ?? "",
    };

    setRows((current) => {
      if (current.length === 1 && isEmptyMedicine(current[0])) return [templateRow];
      if (current.length >= MAX_MEDICINES) return current;
      return [...current, templateRow];
    });
    setMedicineTemplateId("");
  }

  function applyAdviceTemplate(kind: "GENERAL" | "LIFESTYLE" | "DIET" | "EXERCISE", id: string) {
    const template = library.adviceTemplates.find((item) => item.id === id && item.kind === kind);
    if (!template) return;
    if (kind === "GENERAL") setGeneralAdvice((current) => appendTemplateText(current, template.content));
    if (kind === "LIFESTYLE") setLifestyle((current) => appendTemplateText(current, template.content));
    if (kind === "DIET") setDiet((current) => appendTemplateText(current, template.content));
    if (kind === "EXERCISE") setExercise((current) => appendTemplateText(current, template.content));
  }

  function adviceTemplateSelect(kind: "GENERAL" | "LIFESTYLE" | "DIET" | "EXERCISE", label: string) {
    const options = library.adviceTemplates.filter((item) => item.kind === kind);
    if (options.length === 0) return null;
    return (
      <select aria-label={label} defaultValue="" onChange={(event) => { applyAdviceTemplate(kind, event.target.value); event.currentTarget.value = ""; }}>
        <option value="">Apply saved template…</option>
        {options.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
      </select>
    );
  }

  return (
    <>
      <input name="appointmentId" type="hidden" value={appointmentId} />
      {library.medicines.length ? (
        <datalist id="prescription-medicine-catalog">
          {library.medicines.map((medicine) => (
            <option key={medicine.id} value={medicine.name}>
              {[medicine.genericName, medicine.strength, medicine.dosageForm].filter(Boolean).join(" · ")}
            </option>
          ))}
        </datalist>
      ) : null}

      <div className="admin-form-grid prescription-clinical-grid">
        <label className="form-field">
          <span>Diagnosis</span>
          <textarea defaultValue={diagnosis ?? ""} maxLength={8000} name="diagnosis" rows={3} />
        </label>
        <label className="form-field">
          <span>Clinical notes</span>
          <textarea defaultValue={notes ?? ""} maxLength={12000} name="clinicalNotes" rows={3} />
        </label>
        <label className="form-field">
          <span>General advice</span>
          {adviceTemplateSelect("GENERAL", "General advice template")}
          <textarea maxLength={8000} name="advice" onChange={(event) => setGeneralAdvice(event.target.value)} rows={3} value={generalAdvice} />
        </label>
        <label className="form-field">
          <span>Lifestyle advice</span>
          {adviceTemplateSelect("LIFESTYLE", "Lifestyle advice template")}
          <textarea maxLength={8000} name="lifestyleAdvice" onChange={(event) => setLifestyle(event.target.value)} rows={3} value={lifestyle} />
        </label>
        <label className="form-field">
          <span>Diet advice</span>
          {adviceTemplateSelect("DIET", "Diet advice template")}
          <textarea maxLength={8000} name="dietAdvice" onChange={(event) => setDiet(event.target.value)} rows={3} value={diet} />
        </label>
        <label className="form-field">
          <span>Exercise advice</span>
          {adviceTemplateSelect("EXERCISE", "Exercise advice template")}
          <textarea maxLength={8000} name="exerciseAdvice" onChange={(event) => setExercise(event.target.value)} rows={3} value={exercise} />
        </label>
        <label className="form-field">
          <span>Investigation advice</span>
          {library.investigationTemplates.length ? (
            <select aria-label="Investigation template" defaultValue="" onChange={(event) => {
              const template = library.investigationTemplates.find((item) => item.id === event.target.value);
              if (template) setInvestigations((current) => appendTemplateText(current, template.content));
              event.currentTarget.value = "";
            }}>
              <option value="">Apply saved template…</option>
              {library.investigationTemplates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
            </select>
          ) : null}
          <textarea maxLength={8000} name="investigationAdvice" onChange={(event) => setInvestigations(event.target.value)} rows={3} value={investigations} />
        </label>
        <label className="form-field prescription-follow-up-field">
          <span>Follow-up date</span>
          <input defaultValue={followUpDate ?? ""} name="followUpDate" type="date" />
        </label>
      </div>

      <section className="prescription-medicine-editor" aria-label="Prescription medicines">
        <div className="prescription-medicine-toolbar">
          <div>
            <span className="content-kicker">Medicines</span>
            <strong>{rows.length} {rows.length === 1 ? "medicine" : "medicines"}</strong>
            <small>Use the managed medicine database or insert a common regimen template. Up to {MAX_MEDICINES} rows.</small>
          </div>
          <div className="page-action-group">
            {library.medicineTemplates.length ? (
              <>
                <select aria-label="Common medicine template" onChange={(event) => setMedicineTemplateId(event.target.value)} value={medicineTemplateId}>
                  <option value="">Common medicine template…</option>
                  {library.medicineTemplates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                </select>
                <button className="ui-button ui-button-secondary" disabled={!medicineTemplateId || rows.length >= MAX_MEDICINES} onClick={addMedicineTemplate} type="button">Add template</button>
              </>
            ) : null}
            <button className="ui-button ui-button-secondary" disabled={rows.length >= MAX_MEDICINES} onClick={addMedicine} type="button">+ Add medicine</button>
          </div>
        </div>

        <div className="prescription-medicine-list">
          {rows.map((item, index) => (
            <article className="prescription-medicine-row" key={item.key}>
              <div className="prescription-medicine-row-head">
                <div><span>Medicine {index + 1}</span><small>Medicine, dose, frequency and duration are required.</small></div>
                {rows.length > 1 ? <button aria-label={`Remove medicine ${index + 1}`} className="ui-button ui-button-quiet prescription-remove-medicine" onClick={() => removeMedicine(item.key)} type="button">Remove</button> : null}
              </div>

              {library.medicines.length ? (
                <label className="form-field">
                  <span>Medicine database</span>
                  <select aria-label={`Medicine database row ${index + 1}`} defaultValue="" onChange={(event) => { applyMedicineCatalog(item.key, event.target.value); event.currentTarget.value = ""; }}>
                    <option value="">Select medicine to autofill identity…</option>
                    {library.medicines.map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.name}{medicine.strength ? ` · ${medicine.strength}` : ""}{medicine.genericName ? ` · ${medicine.genericName}` : ""}</option>)}
                  </select>
                </label>
              ) : null}

              <div className="prescription-medicine-main-grid">
                <label className="form-field prescription-field-medicine"><span>Medicine *</span><input list="prescription-medicine-catalog" maxLength={160} name="medicineName" onChange={(event) => updateMedicine(item.key, { medicineName: event.target.value })} placeholder="Search or enter medicine name" value={item.medicineName} /></label>
                <label className="form-field"><span>Generic</span><input maxLength={160} name="genericName" onChange={(event) => updateMedicine(item.key, { genericName: event.target.value })} placeholder="Generic name" value={item.genericName} /></label>
                <label className="form-field"><span>Strength</span><input maxLength={80} name="strength" onChange={(event) => updateMedicine(item.key, { strength: event.target.value })} placeholder="100 mg" value={item.strength} /></label>
                <label className="form-field"><span>Dose *</span><input maxLength={120} name="dose" onChange={(event) => updateMedicine(item.key, { dose: event.target.value })} placeholder="1 tablet" value={item.dose} /></label>
                <label className="form-field"><span>Frequency *</span><input maxLength={160} name="frequency" onChange={(event) => updateMedicine(item.key, { frequency: event.target.value })} placeholder="Twice daily" value={item.frequency} /></label>
                <label className="form-field"><span>Duration *</span><input maxLength={120} name="duration" onChange={(event) => updateMedicine(item.key, { duration: event.target.value })} placeholder="5 days" value={item.duration} /></label>
              </div>

              <div className="prescription-medicine-secondary-grid">
                <label className="form-field"><span>Route</span><input maxLength={80} name="route" onChange={(event) => updateMedicine(item.key, { route: event.target.value })} placeholder="Oral" value={item.route} /></label>
                <label className="form-field"><span>Quantity</span><input maxLength={80} name="quantity" onChange={(event) => updateMedicine(item.key, { quantity: event.target.value })} placeholder="10" value={item.quantity} /></label>
                <label className="form-field prescription-field-instructions"><span>Instructions</span><textarea maxLength={1000} name="instructions" onChange={(event) => updateMedicine(item.key, { instructions: event.target.value })} placeholder="Administration or safety instructions" rows={2} value={item.instructions} /></label>
              </div>
            </article>
          ))}
        </div>
      </section>

      <p className="muted-copy prescription-editor-note">Signed prescriptions are immutable. Corrections create a revision; repeat prescription creates a new draft for a later eligible visit.</p>
    </>
  );
}
