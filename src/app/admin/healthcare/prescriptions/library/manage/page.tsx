import { ClinicalFlash } from "@/components/clinical/clinical-flash";
import { ClinicalStatStrip } from "@/components/clinical/doctor-ui";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { loadPrescriptionLibraryAdmin } from "@/lib/clinical/prescription-library";

export const dynamic = "force-dynamic";

const MANAGE_PATH = "/admin/healthcare/prescriptions/library/manage";

function ActiveBadge({ active }: { active: boolean }) {
  return <StatusBadge tone={active ? "success" : "neutral"}>{active ? "Active" : "Inactive"}</StatusBadge>;
}

function ToggleForm({ entity, id, active }: { entity: string; id: string; active: boolean }) {
  return (
    <form action="/api/admin/healthcare/prescriptions/library" method="post">
      <input name="returnTo" type="hidden" value={MANAGE_PATH} />
      <input name="action" type="hidden" value="toggle" />
      <input name="entity" type="hidden" value={entity} />
      <input name="id" type="hidden" value={id} />
      <button className="ui-button ui-button-quiet" type="submit">
        {active ? "Deactivate" : "Activate"}
      </button>
    </form>
  );
}

export default async function PrescriptionLibraryManagePage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  await requirePermission(
    "healthcare.prescriptions.prescription.edit",
    "/admin/healthcare/prescriptions",
  );
  const [query, [medicines, medicineTemplates, adviceTemplates, investigationTemplates]] =
    await Promise.all([searchParams, loadPrescriptionLibraryAdmin()]);

  const activeMedicines = medicines.filter((item) => item.isActive);

  return (
    <div className="content-stack doctor-workspace-page">
      <PageHeader
        actions={
          <div className="page-action-group">
            <ButtonLink href="/admin/healthcare/prescriptions/library" icon="arrow-left" variant="secondary">
              Back to Prescription Pad
            </ButtonLink>
            <ButtonLink href="/admin/healthcare/prescriptions" icon="clipboard" variant="secondary">
              Prescriptions
            </ButtonLink>
          </div>
        }
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Prescriptions", href: "/admin/healthcare/prescriptions" },
          { label: "Prescription Pad", href: "/admin/healthcare/prescriptions/library" },
          { label: "Manage Library" },
        ]}
        description="Build your reusable clinical catalog for instant Prescription Pad autocomplete, one-click regimens, bilingual advice, and lab sets."
        eyebrow="Digital Rx library"
        title="Manage medicine catalog & templates"
      />
      <ClinicalFlash error={query.error} success={query.success} />

      <ClinicalStatStrip
        ariaLabel="Prescription library summary"
        items={[
          {
            label: "Medicines",
            value: String(medicines.length),
            helper: `${activeMedicines.length} active`,
            icon: "book",
            tone: "health",
            href: "#medicines",
          },
          {
            label: "Medicine templates",
            value: String(medicineTemplates.length),
            helper: `${medicineTemplates.filter((item) => item.isActive).length} active`,
            icon: "clipboard",
            tone: "success",
            href: "#medicine-templates",
          },
          {
            label: "Advice templates",
            value: String(adviceTemplates.length),
            helper: `${adviceTemplates.filter((item) => item.isActive).length} active`,
            icon: "message",
            tone: "info",
            href: "#advice-templates",
          },
          {
            label: "Investigation templates",
            value: String(investigationTemplates.length),
            helper: `${investigationTemplates.filter((item) => item.isActive).length} active`,
            icon: "activity",
            tone: "warning",
            href: "#investigation-templates",
          },
        ]}
      />

      {/* Sticky Section Jump Bar */}
      <nav aria-label="Catalog sections" className="rx-manage-jumpbar">
        <a className="rx-manage-jump-link" href="#medicines">
          Medicines <span>{medicines.length}</span>
        </a>
        <a className="rx-manage-jump-link" href="#medicine-templates">
          Regimen templates <span>{medicineTemplates.length}</span>
        </a>
        <a className="rx-manage-jump-link" href="#advice-templates">
          Advice blocks <span>{adviceTemplates.length}</span>
        </a>
        <a className="rx-manage-jump-link" href="#investigation-templates">
          Investigation sets <span>{investigationTemplates.length}</span>
        </a>
      </nav>

      {/* 1. Medicine Database */}
      <section className="rx-manage-pair-grid" id="medicines">
        <SectionCard
          title="Medicine database"
          description="Add brand name, generic, strength, dosage form, and route used by Prescription Pad search."
        >
          <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
            <input name="returnTo" type="hidden" value={MANAGE_PATH} />
            <input name="action" type="hidden" value="create" />
            <input name="entity" type="hidden" value="medicine" />
            <div className="admin-form-grid">
              <label className="form-field"><span>Medicine name *</span><input maxLength={160} name="name" placeholder="Napa Extend" required /></label>
              <label className="form-field"><span>Generic name</span><input maxLength={160} name="genericName" placeholder="Paracetamol" /></label>
              <label className="form-field"><span>Strength</span><input maxLength={80} name="strength" placeholder="665 mg" /></label>
              <label className="form-field"><span>Dosage form</span><input maxLength={80} name="dosageForm" placeholder="Tablet" /></label>
              <label className="form-field"><span>Default route</span><input maxLength={80} name="route" placeholder="Oral" /></label>
              <label className="form-field"><span>Notes</span><textarea maxLength={1000} name="notes" placeholder="Optional clinical note" rows={2} /></label>
            </div>
            <div className="admin-form-actions"><button className="ui-button ui-button-primary" type="submit">Add medicine</button></div>
          </form>
        </SectionCard>

        <SectionCard title={`Saved medicines (${medicines.length})`} description="Edit or deactivate existing catalog entries.">
          <div className="rx-manage-list">
            {medicines.map((item) => (
              <div className="rx-manage-item" key={item.id}>
                <div className="rx-manage-item-top">
                  <div className="rx-manage-item-copy">
                    <strong>{item.name}{item.strength ? ` · ${item.strength}` : ""}</strong>
                    <span>{[item.genericName, item.dosageForm, item.route].filter(Boolean).join(" · ") || "No additional metadata"}</span>
                  </div>
                  <div className="rx-manage-item-actions">
                    <ActiveBadge active={item.isActive} />
                    <ToggleForm active={item.isActive} entity="medicine" id={item.id} />
                  </div>
                </div>
                <details className="rx-manage-edit-drawer">
                  <summary>Edit medicine</summary>
                  <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
                    <input name="returnTo" type="hidden" value={MANAGE_PATH} />
                    <input name="action" type="hidden" value="update" />
                    <input name="entity" type="hidden" value="medicine" />
                    <input name="id" type="hidden" value={item.id} />
                    <div className="admin-form-grid">
                      <label className="form-field"><span>Name</span><input defaultValue={item.name} maxLength={160} name="name" required /></label>
                      <label className="form-field"><span>Generic</span><input defaultValue={item.genericName ?? ""} maxLength={160} name="genericName" /></label>
                      <label className="form-field"><span>Strength</span><input defaultValue={item.strength ?? ""} maxLength={80} name="strength" /></label>
                      <label className="form-field"><span>Dosage form</span><input defaultValue={item.dosageForm ?? ""} maxLength={80} name="dosageForm" /></label>
                      <label className="form-field"><span>Route</span><input defaultValue={item.route ?? ""} maxLength={80} name="route" /></label>
                      <label className="form-field"><span>Notes</span><textarea defaultValue={item.notes ?? ""} maxLength={1000} name="notes" rows={2} /></label>
                    </div>
                    <div className="admin-form-actions"><button className="ui-button ui-button-secondary" type="submit">Save medicine</button></div>
                  </form>
                </details>
              </div>
            ))}
            {medicines.length === 0 ? (
              <p className="rx-manage-empty">No medicines added yet. Use the form on the left to build your clinical formulary.</p>
            ) : null}
          </div>
        </SectionCard>
      </section>

      {/* 2. Common Medicine Templates */}
      <section className="rx-manage-pair-grid" id="medicine-templates">
        <SectionCard
          title="Common medicine template"
          description="Save a complete dose, frequency, and duration regimen for one-click insertion."
        >
          <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
            <input name="returnTo" type="hidden" value={MANAGE_PATH} />
            <input name="action" type="hidden" value="create" />
            <input name="entity" type="hidden" value="medicine-template" />
            <div className="admin-form-grid">
              <label className="form-field"><span>Template name *</span><input maxLength={160} name="name" placeholder="Paracetamol fever course" required /></label>
              <label className="form-field"><span>Medicine database</span><select defaultValue="" name="medicineId"><option value="">Manual medicine</option>{activeMedicines.map((item) => <option key={item.id} value={item.id}>{item.name}{item.strength ? ` · ${item.strength}` : ""}</option>)}</select></label>
              <label className="form-field"><span>Medicine name</span><input maxLength={160} name="medicineName" placeholder="Optional if selected above" /></label>
              <label className="form-field"><span>Generic</span><input maxLength={160} name="genericName" /></label>
              <label className="form-field"><span>Strength</span><input maxLength={80} name="strength" placeholder="500 mg" /></label>
              <label className="form-field"><span>Dose *</span><input maxLength={120} name="dose" placeholder="1 tablet" required /></label>
              <label className="form-field"><span>Route</span><input maxLength={80} name="route" placeholder="Oral" /></label>
              <label className="form-field"><span>Frequency *</span><input maxLength={160} name="frequency" placeholder="১ + ০ + ১ টি" required /></label>
              <label className="form-field"><span>Duration *</span><input maxLength={120} name="duration" placeholder="৭ দিন" required /></label>
              <label className="form-field"><span>Quantity</span><input maxLength={80} name="quantity" placeholder="14 pcs" /></label>
              <label className="form-field"><span>Instructions</span><textarea maxLength={1000} name="instructions" placeholder="খাওয়ার পরে" rows={2} /></label>
            </div>
            <div className="admin-form-actions"><button className="ui-button ui-button-primary" type="submit">Add medicine template</button></div>
          </form>
        </SectionCard>

        <SectionCard title={`Saved regimens (${medicineTemplates.length})`} description="One-click dosage presets shown inside Prescription Pad.">
          <div className="rx-manage-list">
            {medicineTemplates.map((item) => (
              <div className="rx-manage-item" key={item.id}>
                <div className="rx-manage-item-top">
                  <div className="rx-manage-item-copy">
                    <strong>{item.name}</strong>
                    <span>{item.medicineName} · {item.dose} · {item.frequency} · {item.duration}</span>
                  </div>
                  <div className="rx-manage-item-actions">
                    <ActiveBadge active={item.isActive} />
                    <ToggleForm active={item.isActive} entity="medicine-template" id={item.id} />
                  </div>
                </div>
                <details className="rx-manage-edit-drawer">
                  <summary>Edit template</summary>
                  <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
                    <input name="returnTo" type="hidden" value={MANAGE_PATH} />
                    <input name="action" type="hidden" value="update" />
                    <input name="entity" type="hidden" value="medicine-template" />
                    <input name="id" type="hidden" value={item.id} />
                    <div className="admin-form-grid">
                      <label className="form-field"><span>Template name</span><input defaultValue={item.name} maxLength={160} name="name" required /></label>
                      <label className="form-field"><span>Medicine database</span><select defaultValue={item.medicineId ?? ""} name="medicineId"><option value="">Manual medicine</option>{medicines.filter((medicine) => medicine.isActive || medicine.id === item.medicineId).map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.name}{medicine.strength ? ` · ${medicine.strength}` : ""}</option>)}</select></label>
                      <label className="form-field"><span>Medicine name</span><input defaultValue={item.medicineName} maxLength={160} name="medicineName" /></label>
                      <label className="form-field"><span>Generic</span><input defaultValue={item.genericName ?? ""} maxLength={160} name="genericName" /></label>
                      <label className="form-field"><span>Strength</span><input defaultValue={item.strength ?? ""} maxLength={80} name="strength" /></label>
                      <label className="form-field"><span>Dose</span><input defaultValue={item.dose} maxLength={120} name="dose" required /></label>
                      <label className="form-field"><span>Route</span><input defaultValue={item.route ?? ""} maxLength={80} name="route" /></label>
                      <label className="form-field"><span>Frequency</span><input defaultValue={item.frequency} maxLength={160} name="frequency" required /></label>
                      <label className="form-field"><span>Duration</span><input defaultValue={item.duration} maxLength={120} name="duration" required /></label>
                      <label className="form-field"><span>Quantity</span><input defaultValue={item.quantity ?? ""} maxLength={80} name="quantity" /></label>
                      <label className="form-field"><span>Instructions</span><textarea defaultValue={item.instructions ?? ""} maxLength={1000} name="instructions" rows={2} /></label>
                    </div>
                    <div className="admin-form-actions"><button className="ui-button ui-button-secondary" type="submit">Save template</button></div>
                  </form>
                </details>
              </div>
            ))}
            {medicineTemplates.length === 0 ? (
              <p className="rx-manage-empty">No medicine templates saved yet. Add frequently prescribed regimens to save time during consultations.</p>
            ) : null}
          </div>
        </SectionCard>
      </section>

      {/* 3. Advice Templates */}
      <section className="rx-manage-pair-grid" id="advice-templates">
        <SectionCard
          title="Advice template"
          description="Reusable Bangla or English general, lifestyle, diet, and exercise advice blocks."
        >
          <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
            <input name="returnTo" type="hidden" value={MANAGE_PATH} />
            <input name="action" type="hidden" value="create" />
            <input name="entity" type="hidden" value="advice-template" />
            <div className="admin-form-grid">
              <label className="form-field"><span>Template name *</span><input maxLength={160} name="name" placeholder="Low back pain care advice" required /></label>
              <label className="form-field"><span>Advice type *</span><select defaultValue="GENERAL" name="kind"><option value="GENERAL">General advice</option><option value="LIFESTYLE">Lifestyle advice</option><option value="DIET">Diet advice</option><option value="EXERCISE">Exercise advice</option></select></label>
            </div>
            <label className="form-field"><span>Content *</span><textarea maxLength={8000} name="content" placeholder="প্রতি লাইনে একটি করে উপদেশ লিখুন..." required rows={4} /></label>
            <div className="admin-form-actions"><button className="ui-button ui-button-primary" type="submit">Add advice template</button></div>
          </form>
        </SectionCard>

        <SectionCard title={`Saved advice (${adviceTemplates.length})`} description="Appears under Quick Insert → Advice on the pad.">
          <div className="rx-manage-list">
            {adviceTemplates.map((item) => (
              <div className="rx-manage-item" key={item.id}>
                <div className="rx-manage-item-top">
                  <div className="rx-manage-item-copy">
                    <strong>{item.name}</strong>
                    <span>{item.kind} · {item.content.slice(0, 120)}</span>
                  </div>
                  <div className="rx-manage-item-actions">
                    <ActiveBadge active={item.isActive} />
                    <ToggleForm active={item.isActive} entity="advice-template" id={item.id} />
                  </div>
                </div>
                <details className="rx-manage-edit-drawer">
                  <summary>Edit template</summary>
                  <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
                    <input name="returnTo" type="hidden" value={MANAGE_PATH} />
                    <input name="action" type="hidden" value="update" />
                    <input name="entity" type="hidden" value="advice-template" />
                    <input name="id" type="hidden" value={item.id} />
                    <div className="admin-form-grid">
                      <label className="form-field"><span>Name</span><input defaultValue={item.name} maxLength={160} name="name" required /></label>
                      <label className="form-field"><span>Type</span><select defaultValue={item.kind} name="kind"><option value="GENERAL">General advice</option><option value="LIFESTYLE">Lifestyle advice</option><option value="DIET">Diet advice</option><option value="EXERCISE">Exercise advice</option></select></label>
                    </div>
                    <label className="form-field"><span>Content</span><textarea defaultValue={item.content} maxLength={8000} name="content" required rows={4} /></label>
                    <div className="admin-form-actions"><button className="ui-button ui-button-secondary" type="submit">Save template</button></div>
                  </form>
                </details>
              </div>
            ))}
            {adviceTemplates.length === 0 ? (
              <p className="rx-manage-empty">No advice templates yet. Create reusable lifestyle, diet, or post-visit advice blocks.</p>
            ) : null}
          </div>
        </SectionCard>
      </section>

      {/* 4. Investigation Templates */}
      <section className="rx-manage-pair-grid" id="investigation-templates">
        <SectionCard
          title="Investigation template"
          description="Reusable diagnostic lab & imaging panels for common clinical evaluations."
        >
          <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
            <input name="returnTo" type="hidden" value={MANAGE_PATH} />
            <input name="action" type="hidden" value="create" />
            <input name="entity" type="hidden" value="investigation-template" />
            <label className="form-field"><span>Template name *</span><input maxLength={160} name="name" placeholder="Annual metabolic panel" required /></label>
            <label className="form-field"><span>Investigations *</span><textarea maxLength={8000} name="content" placeholder="CBC, HbA1c, Fasting lipid profile, S. Creatinine" required rows={4} /></label>
            <div className="admin-form-actions"><button className="ui-button ui-button-primary" type="submit">Add investigation template</button></div>
          </form>
        </SectionCard>

        <SectionCard title={`Saved investigations (${investigationTemplates.length})`} description="Appears under Quick Insert → Tests on the pad.">
          <div className="rx-manage-list">
            {investigationTemplates.map((item) => (
              <div className="rx-manage-item" key={item.id}>
                <div className="rx-manage-item-top">
                  <div className="rx-manage-item-copy">
                    <strong>{item.name}</strong>
                    <span>{item.content.slice(0, 120)}</span>
                  </div>
                  <div className="rx-manage-item-actions">
                    <ActiveBadge active={item.isActive} />
                    <ToggleForm active={item.isActive} entity="investigation-template" id={item.id} />
                  </div>
                </div>
                <details className="rx-manage-edit-drawer">
                  <summary>Edit template</summary>
                  <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
                    <input name="returnTo" type="hidden" value={MANAGE_PATH} />
                    <input name="action" type="hidden" value="update" />
                    <input name="entity" type="hidden" value="investigation-template" />
                    <input name="id" type="hidden" value={item.id} />
                    <label className="form-field"><span>Name</span><input defaultValue={item.name} maxLength={160} name="name" required /></label>
                    <label className="form-field"><span>Investigations</span><textarea defaultValue={item.content} maxLength={8000} name="content" required rows={4} /></label>
                    <div className="admin-form-actions"><button className="ui-button ui-button-secondary" type="submit">Save template</button></div>
                  </form>
                </details>
              </div>
            ))}
            {investigationTemplates.length === 0 ? (
              <p className="rx-manage-empty">No investigation templates yet. Group commonly ordered tests for one-click prescribing.</p>
            ) : null}
          </div>
        </SectionCard>
      </section>
    </div>
  );
}
