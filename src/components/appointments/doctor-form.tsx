import type { DoctorProfile, MedicalDepartment } from "@/generated/prisma/client";

export function DoctorForm({
  action,
  doctor,
  departments,
  submitLabel,
}: {
  action: string;
  doctor?: DoctorProfile | null;
  departments: MedicalDepartment[];
  submitLabel: string;
}) {
  return (
    <form action={action} className="admin-form-stack" method="post">
      <div className="admin-form-grid admin-form-grid-three">
        <label className="form-field"><span>Doctor code</span><input defaultValue={doctor?.code ?? ""} maxLength={30} name="code" placeholder="DOC-0004" required /></label>
        <label className="form-field"><span>Full name</span><input defaultValue={doctor?.name ?? ""} maxLength={100} name="name" placeholder="Dr. Full Name" required /></label>
        <label className="form-field"><span>Public slug</span><input defaultValue={doctor?.slug ?? ""} maxLength={80} name="slug" placeholder="dr-full-name" /></label>
        <label className="form-field"><span>Department</span><select defaultValue={doctor?.departmentId ?? ""} name="departmentId" required><option disabled value="">Select department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
        <label className="form-field"><span>Designation</span><input defaultValue={doctor?.designation ?? "Consultant"} maxLength={100} name="designation" required /></label>
        <label className="form-field"><span>Specialization</span><input defaultValue={doctor?.specialization ?? ""} maxLength={160} name="specialization" required /></label>
        <label className="form-field"><span>Qualifications</span><input defaultValue={doctor?.qualifications ?? ""} maxLength={300} name="qualifications" /></label>
        <label className="form-field"><span>Experience (years)</span><input defaultValue={doctor?.experienceYears ?? 0} max={80} min={0} name="experienceYears" type="number" /></label>
        <label className="form-field"><span>Display order</span><input defaultValue={doctor?.displayOrder ?? 100} min={0} name="displayOrder" type="number" /></label>
        <label className="form-field"><span>Email</span><input defaultValue={doctor?.email ?? ""} maxLength={254} name="email" type="email" /></label>
        <label className="form-field"><span>Mobile number</span><input defaultValue={doctor?.phone ?? ""} inputMode="tel" maxLength={20} name="phone" placeholder="01XXXXXXXXX" /></label>
        <label className="form-field"><span>Profile image URL</span><input defaultValue={doctor?.imageUrl ?? ""} maxLength={1000} name="imageUrl" type="url" /></label>
        <label className="form-field"><span>Consultation fee (BDT)</span><input defaultValue={doctor ? Number(doctor.consultationFee) : 0} min={0} name="consultationFee" step="0.01" type="number" /></label>
        <label className="form-field"><span>Follow-up fee (BDT)</span><input defaultValue={doctor ? Number(doctor.followUpFee) : 0} min={0} name="followUpFee" step="0.01" type="number" /></label>
        <label className="form-field"><span>Room / chamber</span><input defaultValue={doctor?.roomLabel ?? ""} maxLength={100} name="roomLabel" /></label>
        <label className="form-field"><span>Location</span><input defaultValue={doctor?.location ?? "Holy Life, Rangpur"} maxLength={200} name="location" /></label>
        {doctor ? <label className="form-field"><span>Status</span><select defaultValue={doctor.status} name="status"><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option><option value="ARCHIVED">Archived</option></select></label> : null}
      </div>
      <label className="form-field"><span>Professional bio</span><textarea defaultValue={doctor?.bio ?? ""} maxLength={3000} name="bio" rows={6} /></label>
      <label className="form-check"><input defaultChecked={doctor?.isFeatured ?? false} name="isFeatured" type="checkbox" /><span><strong>Featured doctor</strong><small>Show this doctor earlier on the public appointment page.</small></span></label>
      <div className="admin-form-actions"><button className="ui-button ui-button-primary" type="submit">{submitLabel}</button></div>
    </form>
  );
}
