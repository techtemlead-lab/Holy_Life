import { ClinicalFlash } from "@/components/clinical/clinical-flash";
import { ButtonLink, PageHeader, SectionCard, StatusBadge } from "@/components/ui/panel-ui";
import { requirePermission } from "@/lib/auth/authorization";
import { loadPrescriptionLibraryAdmin } from "@/lib/clinical/prescription-library";

export const dynamic = "force-dynamic";

function ActiveBadge({ active }: { active: boolean }) {
  return <StatusBadge tone={active ? "success" : "neutral"}>{active ? "Active" : "Inactive"}</StatusBadge>;
}

function ToggleForm({ entity, id, active }: { entity: string; id: string; active: boolean }) {
  return (
    <form action="/api/admin/healthcare/prescriptions/library" method="post">
      <input name="action" type="hidden" value="toggle" />
      <input name="entity" type="hidden" value={entity} />
      <input name="id" type="hidden" value={id} />
      <button className="ui-button ui-button-quiet" type="submit">{active ? "Deactivate" : "Activate"}</button>
    </form>
  );
}

export default async function PrescriptionLibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  await requirePermission("healthcare.prescriptions.prescription.edit", "/admin/healthcare/prescriptions");
  const query = await searchParams;
  const [medicines, medicineTemplates, adviceTemplates, investigationTemplates] = await loadPrescriptionLibraryAdmin();

  return (
    <div className="content-stack">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Prescriptions", href: "/admin/healthcare/prescriptions" },
          { label: "Medicine & templates" },
        ]}
        description="Managed medicine database and reusable prescription templates. Inactive entries remain in history but are hidden from new prescriptions."
        eyebrow="Advanced prescription"
        title="Medicine & prescription templates"
        actions={
          <div className="page-action-group">
            <ButtonLink href="/admin/healthcare/prescriptions" icon="arrow-left" variant="secondary">Prescriptions</ButtonLink>
            <ButtonLink href="/admin/healthcare/prescriptions/create" icon="clipboard">Create prescription</ButtonLink>
          </div>
        }
      />
      <ClinicalFlash error={query.error} success={query.success} />

      <div className="content-grid content-grid-main">
        <div className="content-stack">
          <SectionCard title="Medicine database" description="Maintain reusable medicine identity, generic, strength, dosage form and route data.">
            <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
              <input name="action" type="hidden" value="create" />
              <input name="entity" type="hidden" value="medicine" />
              <div className="admin-form-grid">
                <label className="form-field"><span>Medicine name *</span><input maxLength={160} name="name" required /></label>
                <label className="form-field"><span>Generic name</span><input maxLength={160} name="genericName" /></label>
                <label className="form-field"><span>Strength</span><input maxLength={80} name="strength" placeholder="500 mg" /></label>
                <label className="form-field"><span>Dosage form</span><input maxLength={80} name="dosageForm" placeholder="Tablet" /></label>
                <label className="form-field"><span>Default route</span><input maxLength={80} name="route" placeholder="Oral" /></label>
                <label className="form-field"><span>Notes</span><textarea maxLength={1000} name="notes" rows={2} /></label>
              </div>
              <div className="admin-form-actions"><button className="ui-button ui-button-primary" type="submit">Add medicine</button></div>
            </form>
          </SectionCard>

          <SectionCard title="Common medicine template" description="Save a complete common regimen that can be inserted into a prescription with one selection.">
            <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
              <input name="action" type="hidden" value="create" />
              <input name="entity" type="hidden" value="medicine-template" />
              <div className="admin-form-grid">
                <label className="form-field"><span>Template name *</span><input maxLength={160} name="name" required placeholder="Paracetamol fever course" /></label>
                <label className="form-field"><span>Medicine database</span><select defaultValue="" name="medicineId"><option value="">Manual medicine</option>{medicines.filter((item) => item.isActive).map((item) => <option key={item.id} value={item.id}>{item.name}{item.strength ? ` · ${item.strength}` : ""}</option>)}</select></label>
                <label className="form-field"><span>Medicine name</span><input maxLength={160} name="medicineName" placeholder="Optional when medicine database is selected" /></label>
                <label className="form-field"><span>Generic</span><input maxLength={160} name="genericName" /></label>
                <label className="form-field"><span>Strength</span><input maxLength={80} name="strength" /></label>
                <label className="form-field"><span>Dose *</span><input maxLength={120} name="dose" required placeholder="1 tablet" /></label>
                <label className="form-field"><span>Route</span><input maxLength={80} name="route" placeholder="Oral" /></label>
                <label className="form-field"><span>Frequency *</span><input maxLength={160} name="frequency" required placeholder="Twice daily" /></label>
                <label className="form-field"><span>Duration *</span><input maxLength={120} name="duration" required placeholder="5 days" /></label>
                <label className="form-field"><span>Quantity</span><input maxLength={80} name="quantity" /></label>
                <label className="form-field"><span>Instructions</span><textarea maxLength={1000} name="instructions" rows={2} /></label>
              </div>
              <div className="admin-form-actions"><button className="ui-button ui-button-primary" type="submit">Add medicine template</button></div>
            </form>
          </SectionCard>

          <SectionCard title="Advice template" description="Reusable general, lifestyle, diet and exercise advice blocks.">
            <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
              <input name="action" type="hidden" value="create" />
              <input name="entity" type="hidden" value="advice-template" />
              <div className="admin-form-grid">
                <label className="form-field"><span>Template name *</span><input maxLength={160} name="name" required /></label>
                <label className="form-field"><span>Advice type *</span><select defaultValue="GENERAL" name="kind"><option value="GENERAL">General advice</option><option value="LIFESTYLE">Lifestyle advice</option><option value="DIET">Diet advice</option><option value="EXERCISE">Exercise advice</option></select></label>
                <label className="form-field"><span>Content *</span><textarea maxLength={8000} name="content" required rows={4} /></label>
              </div>
              <div className="admin-form-actions"><button className="ui-button ui-button-primary" type="submit">Add advice template</button></div>
            </form>
          </SectionCard>

          <SectionCard title="Investigation template" description="Reusable investigation bundles for common clinical workups.">
            <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
              <input name="action" type="hidden" value="create" />
              <input name="entity" type="hidden" value="investigation-template" />
              <div className="admin-form-grid">
                <label className="form-field"><span>Template name *</span><input maxLength={160} name="name" required /></label>
                <label className="form-field"><span>Investigations *</span><textarea maxLength={8000} name="content" required rows={4} placeholder="CBC, HbA1c, serum creatinine" /></label>
              </div>
              <div className="admin-form-actions"><button className="ui-button ui-button-primary" type="submit">Add investigation template</button></div>
            </form>
          </SectionCard>
        </div>

        <aside className="content-stack">
          <SectionCard title={`Medicine database (${medicines.length})`}>
            <div className="content-stack">
              {medicines.map((item) => (
                <div className="notice-box" key={item.id}>
                  <div>
                    <strong>{item.name}{item.strength ? ` · ${item.strength}` : ""}</strong>
                    <span>{[item.genericName, item.dosageForm, item.route].filter(Boolean).join(" · ") || "No additional metadata"}</span>
                    <details>
                      <summary>Edit medicine</summary>
                      <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
                        <input name="action" type="hidden" value="update" />
                        <input name="entity" type="hidden" value="medicine" />
                        <input name="id" type="hidden" value={item.id} />
                        <label className="form-field"><span>Name</span><input defaultValue={item.name} maxLength={160} name="name" required /></label>
                        <label className="form-field"><span>Generic</span><input defaultValue={item.genericName ?? ""} maxLength={160} name="genericName" /></label>
                        <label className="form-field"><span>Strength</span><input defaultValue={item.strength ?? ""} maxLength={80} name="strength" /></label>
                        <label className="form-field"><span>Dosage form</span><input defaultValue={item.dosageForm ?? ""} maxLength={80} name="dosageForm" /></label>
                        <label className="form-field"><span>Route</span><input defaultValue={item.route ?? ""} maxLength={80} name="route" /></label>
                        <label className="form-field"><span>Notes</span><textarea defaultValue={item.notes ?? ""} maxLength={1000} name="notes" rows={2} /></label>
                        <button className="ui-button ui-button-secondary" type="submit">Save medicine</button>
                      </form>
                    </details>
                  </div>
                  <div className="page-action-group"><ActiveBadge active={item.isActive} /><ToggleForm active={item.isActive} entity="medicine" id={item.id} /></div>
                </div>
              ))}
              {medicines.length === 0 ? <p className="muted-copy">No medicines yet.</p> : null}
            </div>
          </SectionCard>

          <SectionCard title={`Medicine templates (${medicineTemplates.length})`}>
            <div className="content-stack">
              {medicineTemplates.map((item) => (
                <div className="notice-box" key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <span>{item.medicineName} · {item.dose} · {item.frequency} · {item.duration}</span>
                    <details>
                      <summary>Edit template</summary>
                      <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
                        <input name="action" type="hidden" value="update" />
                        <input name="entity" type="hidden" value="medicine-template" />
                        <input name="id" type="hidden" value={item.id} />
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
                        <button className="ui-button ui-button-secondary" type="submit">Save template</button>
                      </form>
                    </details>
                  </div>
                  <div className="page-action-group"><ActiveBadge active={item.isActive} /><ToggleForm active={item.isActive} entity="medicine-template" id={item.id} /></div>
                </div>
              ))}
              {medicineTemplates.length === 0 ? <p className="muted-copy">No medicine templates yet.</p> : null}
            </div>
          </SectionCard>

          <SectionCard title={`Advice templates (${adviceTemplates.length})`}>
            <div className="content-stack">
              {adviceTemplates.map((item) => (
                <div className="notice-box" key={item.id}>
                  <div>
                    <strong>{item.name}</strong><span>{item.kind} · {item.content.slice(0, 100)}</span>
                    <details>
                      <summary>Edit template</summary>
                      <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
                        <input name="action" type="hidden" value="update" />
                        <input name="entity" type="hidden" value="advice-template" />
                        <input name="id" type="hidden" value={item.id} />
                        <label className="form-field"><span>Name</span><input defaultValue={item.name} maxLength={160} name="name" required /></label>
                        <label className="form-field"><span>Type</span><select defaultValue={item.kind} name="kind"><option value="GENERAL">General advice</option><option value="LIFESTYLE">Lifestyle advice</option><option value="DIET">Diet advice</option><option value="EXERCISE">Exercise advice</option></select></label>
                        <label className="form-field"><span>Content</span><textarea defaultValue={item.content} maxLength={8000} name="content" required rows={4} /></label>
                        <button className="ui-button ui-button-secondary" type="submit">Save template</button>
                      </form>
                    </details>
                  </div>
                  <div className="page-action-group"><ActiveBadge active={item.isActive} /><ToggleForm active={item.isActive} entity="advice-template" id={item.id} /></div>
                </div>
              ))}
              {adviceTemplates.length === 0 ? <p className="muted-copy">No advice templates yet.</p> : null}
            </div>
          </SectionCard>

          <SectionCard title={`Investigation templates (${investigationTemplates.length})`}>
            <div className="content-stack">
              {investigationTemplates.map((item) => (
                <div className="notice-box" key={item.id}>
                  <div>
                    <strong>{item.name}</strong><span>{item.content.slice(0, 100)}</span>
                    <details>
                      <summary>Edit template</summary>
                      <form action="/api/admin/healthcare/prescriptions/library" className="admin-form-stack" method="post">
                        <input name="action" type="hidden" value="update" />
                        <input name="entity" type="hidden" value="investigation-template" />
                        <input name="id" type="hidden" value={item.id} />
                        <label className="form-field"><span>Name</span><input defaultValue={item.name} maxLength={160} name="name" required /></label>
                        <label className="form-field"><span>Content</span><textarea defaultValue={item.content} maxLength={8000} name="content" required rows={4} /></label>
                        <button className="ui-button ui-button-secondary" type="submit">Save template</button>
                      </form>
                    </details>
                  </div>
                  <div className="page-action-group"><ActiveBadge active={item.isActive} /><ToggleForm active={item.isActive} entity="investigation-template" id={item.id} /></div>
                </div>
              ))}
              {investigationTemplates.length === 0 ? <p className="muted-copy">No investigation templates yet.</p> : null}
            </div>
          </SectionCard>
        </aside>
      </div>
    </div>
  );
}
