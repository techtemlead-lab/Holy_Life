"use client";

import { useRef, useState } from "react";
import type { PrescriptionItem } from "@/generated/prisma/client";

const MAX_MEDICINES = 12;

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
}) {
  const nextRowId = useRef(items.length + 1);
  const [rows, setRows] = useState<MedicineRow[]>(() =>
    items.length ? items.map(rowFromItem) : [emptyRow("new-1")],
  );

  function addMedicine() {
    setRows((current) => {
      if (current.length >= MAX_MEDICINES) return current;
      const key = `new-${nextRowId.current}`;
      nextRowId.current += 1;
      return [...current, emptyRow(key)];
    });
  }

  function removeMedicine(key: string) {
    setRows((current) => (current.length > 1 ? current.filter((row) => row.key !== key) : current));
  }

  return (
    <>
      <input name="appointmentId" type="hidden" value={appointmentId} />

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
          <textarea defaultValue={advice ?? ""} maxLength={8000} name="advice" rows={3} />
        </label>
        <label className="form-field">
          <span>Lifestyle advice</span>
          <textarea defaultValue={lifestyleAdvice ?? ""} maxLength={8000} name="lifestyleAdvice" rows={3} />
        </label>
        <label className="form-field">
          <span>Diet advice</span>
          <textarea defaultValue={dietAdvice ?? ""} maxLength={8000} name="dietAdvice" rows={3} />
        </label>
        <label className="form-field">
          <span>Exercise advice</span>
          <textarea defaultValue={exerciseAdvice ?? ""} maxLength={8000} name="exerciseAdvice" rows={3} />
        </label>
        <label className="form-field">
          <span>Investigation advice</span>
          <textarea defaultValue={investigationAdvice ?? ""} maxLength={8000} name="investigationAdvice" rows={3} />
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
            <strong>
              {rows.length} {rows.length === 1 ? "medicine" : "medicines"}
            </strong>
            <small>Up to {MAX_MEDICINES} rows. Only visible rows are submitted.</small>
          </div>
          <button
            className="ui-button ui-button-secondary"
            disabled={rows.length >= MAX_MEDICINES}
            onClick={addMedicine}
            type="button"
          >
            + Add medicine
          </button>
        </div>

        <div className="prescription-medicine-list">
          {rows.map((item, index) => (
            <article className="prescription-medicine-row" key={item.key}>
              <div className="prescription-medicine-row-head">
                <div>
                  <span>Medicine {index + 1}</span>
                  <small>Medicine, dose, frequency and duration are required.</small>
                </div>
                {rows.length > 1 ? (
                  <button
                    aria-label={`Remove medicine ${index + 1}`}
                    className="ui-button ui-button-quiet prescription-remove-medicine"
                    onClick={() => removeMedicine(item.key)}
                    type="button"
                  >
                    Remove
                  </button>
                ) : null}
              </div>

              <div className="prescription-medicine-main-grid">
                <label className="form-field prescription-field-medicine">
                  <span>Medicine *</span>
                  <input
                    defaultValue={item.medicineName}
                    maxLength={160}
                    name="medicineName"
                    placeholder="Medicine name"
                  />
                </label>
                <label className="form-field">
                  <span>Generic</span>
                  <input defaultValue={item.genericName} maxLength={160} name="genericName" placeholder="Generic name" />
                </label>
                <label className="form-field">
                  <span>Strength</span>
                  <input defaultValue={item.strength} maxLength={80} name="strength" placeholder="100 mg" />
                </label>
                <label className="form-field">
                  <span>Dose *</span>
                  <input defaultValue={item.dose} maxLength={120} name="dose" placeholder="1 tablet" />
                </label>
                <label className="form-field">
                  <span>Frequency *</span>
                  <input
                    defaultValue={item.frequency}
                    maxLength={160}
                    name="frequency"
                    placeholder="Twice daily"
                  />
                </label>
                <label className="form-field">
                  <span>Duration *</span>
                  <input defaultValue={item.duration} maxLength={120} name="duration" placeholder="5 days" />
                </label>
              </div>

              <div className="prescription-medicine-secondary-grid">
                <label className="form-field">
                  <span>Route</span>
                  <input defaultValue={item.route} maxLength={80} name="route" placeholder="Oral" />
                </label>
                <label className="form-field">
                  <span>Quantity</span>
                  <input defaultValue={item.quantity} maxLength={80} name="quantity" placeholder="10" />
                </label>
                <label className="form-field prescription-field-instructions">
                  <span>Instructions</span>
                  <textarea
                    defaultValue={item.instructions}
                    maxLength={1000}
                    name="instructions"
                    placeholder="Administration or safety instructions"
                    rows={2}
                  />
                </label>
              </div>
            </article>
          ))}
        </div>
      </section>

      <p className="muted-copy prescription-editor-note">
        Signed prescriptions are immutable. Corrections create a new revision without changing the signed version.
      </p>
    </>
  );
}
