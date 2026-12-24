import {
  DoctorAccountFields,
  type LinkableDoctorUser,
  type LinkedDoctorUser,
} from "@/components/appointments/doctor-account-fields";
import { DoctorImageField } from "@/components/appointments/doctor-image-field";
import type { DoctorProfile, MedicalDepartment } from "@/generated/prisma/client";

export function DoctorForm({
  action,
  doctor,
  departments,
  submitLabel,
  suggestedCode,
  linkedUser = null,
  linkableUsers = [],
}: {
  action: string;
  doctor?: DoctorProfile | null;
  departments: MedicalDepartment[];
  submitLabel: string;
  suggestedCode?: string;
  linkedUser?: LinkedDoctorUser | null;
  linkableUsers?: LinkableDoctorUser[];
}) {
  return (
    <form
      action={action}
      className="admin-form-stack doctor-profile-form space-y-5"
      encType="multipart/form-data"
      method="post"
    >
      {/* Section 01: Identity & public profile */}
      <section className="admin-form-section doctor-form-section rounded-2xl border border-border/75 bg-card p-5 shadow-2xs sm:p-6">
        <div className="admin-form-section-heading doctor-form-section-heading mb-4 flex items-start gap-3 border-b border-border/70 pb-4">
          <span className="doctor-form-section-number">01</span>
          <div>
            <strong className="block text-sm font-bold text-foreground">Identity &amp; public profile</strong>
            <span className="text-xs text-muted-foreground">
              Core identity shown across Our Expertise, appointments, and clinical administration.
            </span>
          </div>
        </div>

        <div className="doctor-form-grid">
          <label className="form-field doctor-form-span-2">
            <span>Doctor code <em className="not-italic text-rose-600">*</em></span>
            <input
              defaultValue={doctor?.code ?? suggestedCode ?? ""}
              maxLength={30}
              name="code"
              placeholder="DOC-0004"
              required
            />
          </label>
          <label className="form-field doctor-form-span-2">
            <span>Experience (years)</span>
            <input defaultValue={doctor?.experienceYears ?? 0} max={80} min={0} name="experienceYears" type="number" />
          </label>
          <label className="form-field doctor-form-span-2">
            <span>Display order</span>
            <input defaultValue={doctor?.displayOrder ?? 100} min={0} name="displayOrder" type="number" />
          </label>

          <label className="form-field doctor-form-span-3">
            <span>Full name (English) <em className="not-italic text-rose-600">*</em></span>
            <input defaultValue={doctor?.name ?? ""} maxLength={100} name="name" placeholder="Dr. Full Name" required />
          </label>
          <label className="form-field doctor-form-span-3">
            <span>পূর্ণ নাম (বাংলা)</span>
            <input defaultValue={doctor?.nameBn ?? ""} maxLength={100} name="nameBn" placeholder="ডা. পূর্ণ নাম" />
          </label>

          <label className="form-field doctor-form-span-3">
            <span>Public slug</span>
            <input defaultValue={doctor?.slug ?? ""} maxLength={80} name="slug" placeholder="dr-full-name (auto if blank)" />
          </label>
          <label className="form-field doctor-form-span-3">
            <span>Department <em className="not-italic text-rose-600">*</em></span>
            <select defaultValue={doctor?.departmentId ?? ""} name="departmentId" required>
              <option disabled value="">Select department</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}{department.nameBn ? ` / ${department.nameBn}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field doctor-form-span-3">
            <span>Designation (English) <em className="not-italic text-rose-600">*</em></span>
            <input defaultValue={doctor?.designation ?? "Consultant"} maxLength={100} name="designation" required />
          </label>
          <label className="form-field doctor-form-span-3">
            <span>পদবি (বাংলা)</span>
            <input defaultValue={doctor?.designationBn ?? ""} maxLength={100} name="designationBn" />
          </label>

          <label className="form-field doctor-form-span-3">
            <span>Specialization (English) <em className="not-italic text-rose-600">*</em></span>
            <input defaultValue={doctor?.specialization ?? ""} maxLength={160} name="specialization" required />
          </label>
          <label className="form-field doctor-form-span-3">
            <span>বিশেষায়ন (বাংলা)</span>
            <input defaultValue={doctor?.specializationBn ?? ""} maxLength={160} name="specializationBn" />
          </label>

          <label className="form-field doctor-form-span-3">
            <span>Qualifications (English)</span>
            <input defaultValue={doctor?.qualifications ?? ""} maxLength={300} name="qualifications" placeholder="MBBS, FCPS, MD..." />
          </label>
          <label className="form-field doctor-form-span-3">
            <span>যোগ্যতা (বাংলা)</span>
            <input defaultValue={doctor?.qualificationsBn ?? ""} maxLength={300} name="qualificationsBn" />
          </label>

          <label className="form-field doctor-form-span-3">
            <span>Status</span>
            {doctor ? (
              <select defaultValue={doctor.status} name="status">
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            ) : (
              <input disabled value="Active after creation" />
            )}
          </label>

          <label className="form-check doctor-form-featured doctor-form-span-3">
            <input defaultChecked={doctor?.isFeatured ?? false} name="isFeatured" type="checkbox" />
            <span>
              <strong>Featured doctor</strong>
              <small>Show this doctor earlier on Our Expertise and appointment listings.</small>
            </span>
          </label>
        </div>
      </section>

      {/* Section 02: Contact, chamber & fees */}
      <section className="admin-form-section doctor-form-section rounded-2xl border border-border/75 bg-card p-5 shadow-2xs sm:p-6">
        <div className="admin-form-section-heading doctor-form-section-heading mb-4 flex items-start gap-3 border-b border-border/70 pb-4">
          <span className="doctor-form-section-number">02</span>
          <div>
            <strong className="block text-sm font-bold text-foreground">Contact, chamber &amp; fees</strong>
            <span className="text-xs text-muted-foreground">
              Only publish contact and chamber information approved for public use.
            </span>
          </div>
        </div>

        <div className="doctor-form-grid">
          <label className="form-field doctor-form-span-3">
            <span>Email</span>
            <input defaultValue={doctor?.email ?? ""} maxLength={254} name="email" placeholder="doctor@holylife.com" type="email" />
          </label>
          <label className="form-field doctor-form-span-3">
            <span>Mobile number</span>
            <input defaultValue={doctor?.phone ?? ""} inputMode="tel" maxLength={20} name="phone" placeholder="01XXXXXXXXX" />
          </label>

          <label className="form-field doctor-form-span-3">
            <span>Consultation fee (BDT)</span>
            <input defaultValue={doctor ? Number(doctor.consultationFee) : 0} min={0} name="consultationFee" step="0.01" type="number" />
          </label>
          <label className="form-field doctor-form-span-3">
            <span>Follow-up fee (BDT)</span>
            <input defaultValue={doctor ? Number(doctor.followUpFee) : 0} min={0} name="followUpFee" step="0.01" type="number" />
          </label>

          <label className="form-field doctor-form-span-3">
            <span>Room / chamber (English)</span>
            <input defaultValue={doctor?.roomLabel ?? ""} maxLength={100} name="roomLabel" placeholder="Chamber 201" />
          </label>
          <label className="form-field doctor-form-span-3">
            <span>কক্ষ / চেম্বার (বাংলা)</span>
            <input defaultValue={doctor?.roomLabelBn ?? ""} maxLength={100} name="roomLabelBn" />
          </label>

          <label className="form-field doctor-form-span-3">
            <span>Location (English)</span>
            <input defaultValue={doctor?.location ?? "Holy Life, Rangpur"} maxLength={200} name="location" />
          </label>
          <label className="form-field doctor-form-span-3">
            <span>স্থান (বাংলা)</span>
            <input defaultValue={doctor?.locationBn ?? "Holy Life, রংপুর"} maxLength={200} name="locationBn" />
          </label>
        </div>
      </section>

      {/* Section 03: Biography & profile media */}
      <section className="admin-form-section doctor-form-section rounded-2xl border border-border/75 bg-card p-5 shadow-2xs sm:p-6">
        <div className="admin-form-section-heading doctor-form-section-heading mb-4 flex items-start gap-3 border-b border-border/70 pb-4">
          <span className="doctor-form-section-number">03</span>
          <div>
            <strong className="block text-sm font-bold text-foreground">Biography &amp; profile media</strong>
            <span className="text-xs text-muted-foreground">
              Keep the public biography concise, trustworthy, and consistent in both languages.
            </span>
          </div>
        </div>

        <div className="doctor-form-grid doctor-form-bio-grid">
          <label className="form-field doctor-form-span-3">
            <span>Professional bio (English)</span>
            <textarea defaultValue={doctor?.bio ?? ""} maxLength={3000} name="bio" rows={5} />
          </label>
          <label className="form-field doctor-form-span-3">
            <span>পেশাগত পরিচিতি (বাংলা)</span>
            <textarea defaultValue={doctor?.bioBn ?? ""} maxLength={3000} name="bioBn" rows={5} />
          </label>

          <div className="doctor-profile-photo-row doctor-form-span-6">
            <DoctorImageField currentImageUrl={doctor?.imageUrl ?? null} doctorName={doctor?.name ?? "Doctor"} />
          </div>
        </div>
      </section>

      {/* Section 04: Doctor Login & Portal Access */}
      <section className="admin-form-section doctor-form-section rounded-2xl border border-border/75 bg-card p-5 shadow-2xs sm:p-6">
        <div className="admin-form-section-heading doctor-form-section-heading mb-4 flex items-start gap-3 border-b border-border/70 pb-4">
          <span className="doctor-form-section-number">04</span>
          <div>
            <strong className="block text-sm font-bold text-foreground">Doctor login &amp; portal access</strong>
            <span className="text-xs text-muted-foreground">
              Set Email &amp; Password so the doctor can sign in at /admin-login to view appointments, patients, prescriptions, and earnings.
            </span>
          </div>
        </div>

        <DoctorAccountFields
          linkableUsers={linkableUsers}
          linkedUser={linkedUser}
          mode={doctor ? "edit" : "create"}
        />
      </section>

      <div className="doctor-form-save-bar rounded-2xl border border-border/75 bg-card p-4 shadow-2xs sm:px-6">
        <div>
          <strong>Ready to save?</strong>
          <span>Changes apply to Admin workflows, doctor portal access, and the public Our Expertise profile after saving.</span>
        </div>
        <button
          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg px-5 !text-xs !font-semibold !leading-none !text-white shadow-xs transition hover:opacity-95"
          style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
          type="submit"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
