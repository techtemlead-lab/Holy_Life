# Phase 12 — Advanced Healthcare & Prescription

Phase 12 turns the Phase 5 patient/appointment identity layer into an auditable clinical-record workflow without changing the existing appointment or finance source-of-truth boundaries.

## Scope

- longitudinal `PatientClinicalProfile`;
- one `ClinicalEncounter` per appointment;
- append-only `PatientVital` measurements;
- versioned `Prescription` and `PrescriptionItem` records;
- draft → authenticated sign-and-lock → optional void lifecycle;
- immutable signed versions with revision chains rather than in-place edits;
- doctor/patient/appointment linking enforced by database foreign keys;
- patient dashboard views for signed prescriptions and own clinical history;
- print/PDF-ready prescription layout through browser print;
- sensitive-read and mutation audit events;
- existing Phase 3 RBAC permissions for clinical records and prescriptions.

## Clinical trust boundary

A Holy Life prescription signature in this phase is an **authenticated application action**, not a cryptographic qualified/e-signature certificate. Signing records the authenticated actor and timestamp and locks the prescription version.

Only the appointment's linked doctor account or the Primary Super Admin can sign or void a signed prescription. Having a broad administrative role alone is not enough to impersonate a clinician.

## Immutability and revisions

`SIGNED` and `VOIDED` prescription versions are immutable through the application service. A correction starts a new `DRAFT` version linked through `supersedesId`. The previous signed version remains queryable in history.

This avoids overwriting clinical instructions after they have been finalized.

## Sensitive-data access

Admin clinical record pages require `healthcare.patients.clinical-record.view`. Mutations require `healthcare.patients.clinical-record.edit`. Prescription actions continue to use the pre-existing Phase 3 prescription permissions.

Data-scope rules are inherited from the existing healthcare RBAC model. Doctor-role access remains assigned/own scoped; broad department/all access continues only for roles already configured with those scopes.

Patient dashboard queries are always anchored to `PatientProfile.userId === currentUser.id`. Draft and voided prescriptions are not shown to patients.

Sensitive page views write `VIEW_SENSITIVE_DATA` audit events. Audit metadata intentionally excludes diagnosis, medicine, and other clinical content.

## Vitals

Vitals are append-only from the application UI. Phase 12 uses broad technical input bounds only to reject malformed values; it does not diagnose, interpret, or classify measurements.

## Prescription print

The print view is HTML/CSS optimized for browser Print / Save as PDF. It does not claim a cryptographic PDF signature. Draft/voided admin print views carry a non-final warning. Patient print views are restricted to signed prescriptions owned by the current linked patient account.

## Deferred

The following are deliberately outside Phase 12:

- external EHR/HIS interoperability;
- FHIR/HL7 exchange;
- lab/radiology result ingestion;
- medicine inventory prescribing integration;
- controlled-drug/e-prescribing regulatory certification;
- cryptographic document signatures;
- patient-uploaded medical files;
- telemedicine/video consultation.

These require separate compliance, provider, and data-retention decisions.

## Phase 11 note

Phase 12 is based on deployed commit `91cc441d3827096a4cacfb294d22ffd924cd7019`. Phase 11 SSLCOMMERZ sandbox acceptance remains pending by explicit project decision; Phase 12 does not alter the payment gateway implementation.
