import {
  DoctorAccountFields,
  type LinkableDoctorUser,
  type LinkedDoctorUser,
} from "@/components/appointments/doctor-account-fields";
import { DoctorBiographyMediaSection } from "@/components/appointments/doctor-biography-media-section";
import { DoctorImageField } from "@/components/appointments/doctor-image-field";
import type { DoctorProfile, MedicalDepartment } from "@/generated/prisma/client";
import {
  DEFAULT_DOCTOR_PROFILE_META,
  type DoctorProfileMeta,
} from "@/lib/appointments/doctor-profile-meta";

export function DoctorForm({
  action,
  doctor,
  departments,
  submitLabel,
  suggestedCode,
  linkedUser = null,
  linkableUsers = [],
  profileMeta,
}: {
  action: string;
  doctor?: DoctorProfile | null;
  departments: MedicalDepartment[];
  submitLabel: string;
  suggestedCode?: string;
  linkedUser?: LinkedDoctorUser | null;
  linkableUsers?: LinkableDoctorUser[];
  profileMeta?: DoctorProfileMeta;
}) {
  const initialMeta: DoctorProfileMeta = profileMeta ?? {
    languages: [...DEFAULT_DOCTOR_PROFILE_META.languages],
    areasOfExpertise: [],
    tagline: "",
    workExperience: [],
  };

  return (
    <form
      action={action}
      className="admin-form-stack doctor-profile-form space-y-5"
      encType="multipart/form-data"
      method="post"
    >
      {/* Section 01: Identity & public profile */}
      <section className="admin-form-section doctor-form-section">
        <div className="admin-form-section-heading doctor-form-section-heading">
          <span className="doctor-form-section-number">01</span>
          <div>
            <strong>Identity &amp; public profile</strong>
            <span>
              Core identity shown across Our Expertise, appointments, and clinical administration.
            </span>
          </div>
          <span className="doctor-form-section-pill">
            <span className="doctor-form-section-pill-dot" aria-hidden="true" />
            Visible on Public Profile
          </span>
        </div>

        <div className="doctor-form-grid">
          <label className="form-field doctor-form-span-3">
            <span>Doctor code <em className="not-italic text-rose-600">*</em></span>
            <input
              defaultValue={doctor?.code ?? suggestedCode ?? ""}
              maxLength={30}
              name="code"
              placeholder="DOC-0004"
              required
            />
          </label>
          <label className="form-field doctor-form-span-3">
            <span>Display order (Appointment index)</span>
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
      <section className="admin-form-section doctor-form-section">
        <div className="admin-form-section-heading doctor-form-section-heading">
          <span className="doctor-form-section-number">02</span>
          <div>
            <strong>Contact, chamber &amp; fees</strong>
            <span>
              Only publish contact and chamber information approved for public use.
            </span>
          </div>
          <span className="doctor-form-section-pill">
            <span className="doctor-form-section-pill-dot" aria-hidden="true" />
            Chamber &amp; Billing
          </span>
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

      {/* Section 03: Biography, Experience & Profile Media */}
      <section className="admin-form-section doctor-form-section">
        <div className="admin-form-section-heading doctor-form-section-heading">
          <span className="doctor-form-section-number">03</span>
          <div>
            <strong>Biography, Experience &amp; Profile Media</strong>
            <span>
              Configure the doctor&apos;s public portrait, bilingual biography, clinical experience, and highlights.
            </span>
          </div>
          <span className="doctor-form-section-pill">
            <span className="doctor-form-section-pill-dot" aria-hidden="true" />
            Visible on Public Profile
          </span>
        </div>

        <DoctorBiographyMediaSection
          initialBio={doctor?.bio ?? ""}
          initialBioBn={doctor?.bioBn ?? ""}
          initialExperienceYears={doctor?.experienceYears ?? 0}
          initialMeta={initialMeta}
          photoSlot={
            <DoctorImageField
              currentImageUrl={doctor?.imageUrl ?? null}
              doctorName={doctor?.name ?? "Doctor"}
            />
          }
          submitLabel={submitLabel}
        />
      </section>

      {/* Section 04: Doctor Login & Portal Access */}
      <section className="admin-form-section doctor-form-section">
        <div className="admin-form-section-heading doctor-form-section-heading">
          <span className="doctor-form-section-number">04</span>
          <div>
            <strong>Doctor login &amp; portal access</strong>
            <span>
              Set Email &amp; Password so the doctor can sign in at /admin-login to view appointments, patients, prescriptions, and earnings.
            </span>
          </div>
          <span className="doctor-form-section-pill">
            <span className="doctor-form-section-pill-dot" aria-hidden="true" />
            Portal Access
          </span>
        </div>

        <div className="p-5 sm:p-6">
          <DoctorAccountFields
            linkableUsers={linkableUsers}
            linkedUser={linkedUser}
            mode={doctor ? "edit" : "create"}
          />
        </div>
      </section>

      <div className="doctor-form-save-bar">
        <div>
          <strong>Ready to save?</strong>
          <span>Changes apply to Admin workflows, doctor portal access, and the public Our Expertise profile after saving.</span>
        </div>
        <button
          className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl px-6 !text-[14px] !font-semibold !leading-none !text-white shadow-sm transition hover:opacity-95"
          style={{ backgroundColor: "#0C2E28", color: "#ffffff" }}
          type="submit"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
