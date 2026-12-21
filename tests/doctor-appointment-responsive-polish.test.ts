import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const doctorPage = readFileSync("src/app/admin/healthcare/doctors/page.tsx", "utf8");
const doctorFilters = readFileSync("src/components/appointments/doctor-directory-filters.tsx", "utf8");
const appointmentList = readFileSync("src/components/appointments/admin-appointment-list.tsx", "utf8");
const appointmentFilters = readFileSync("src/components/appointments/appointment-directory-filters.tsx", "utf8");
const mobileMenu = readFileSync("src/components/layout/public-mobile-menu.tsx", "utf8");
const styles = readFileSync("src/app/globals.css", "utf8");

test("doctor management uses auto filters and purpose-built mobile records", () => {
  assert.match(doctorPage, /DoctorDirectoryFilters/);
  assert.match(doctorPage, /doctor-admin-mobile-directory/);
  assert.doesNotMatch(doctorPage, />Apply filters</);
  assert.doesNotMatch(doctorPage, />Reset</);
  assert.match(doctorFilters, /router\.replace/);
  assert.match(doctorFilters, /320/);
  assert.match(doctorFilters, /Clear filters/);
});

test("appointment management uses auto filters and mobile appointment cards", () => {
  const workspace = readFileSync("src/components/clinical/appointments-workspace.tsx", "utf8");
  assert.match(appointmentList, /<AppointmentsWorkspace/);
  assert.match(workspace, /router\.replace/);
  assert.match(workspace, /320/);
  assert.match(workspace, /Clear filters/);
  assert.doesNotMatch(workspace, />Apply</);
  assert.doesNotMatch(workspace, />Reset</);
});

test("mobile healthcare tables switch to records and checkbox sizing is constrained", () => {
  assert.match(styles, /@media \(max-width: 1024px\)[\s\S]*\.healthcare-desktop-table \{ display: none; \}/);
  assert.match(styles, /\.healthcare-mobile-directory \{ display: grid;/);
  assert.match(styles, /\.form-check > input\[type="checkbox"\]/);
  assert.match(styles, /min-height: 18px !important/);
});

test("workspace tabs no longer depend on clipped horizontal strips on mobile", () => {
  assert.match(styles, /\.panel-context-tab-list \{[\s\S]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /\.panel-context-tab-pill \{[\s\S]*white-space: normal/);
});

test("public mobile navigation is full-height and exposes active navigation state", () => {
  assert.match(mobileMenu, /aria-modal="true"/);
  assert.match(mobileMenu, /aria-current=\{active \? "page"/);
  assert.match(mobileMenu, /className=\{active \? "is-active"/);
  assert.match(styles, /\.public-mobile-drawer \{[\s\S]*height: 100dvh !important/);
  assert.match(styles, /\.public-mobile-links \{[\s\S]*display: grid !important/);
  assert.match(styles, /\.public-mobile-links a\.is-active/);
});

test("public appointment and schedule mobile surfaces receive compact responsive rules", () => {
  assert.match(styles, /\.appointment-hero \{ padding: 42px 0 36px; \}/);
  assert.match(styles, /\.appointment-selector-card,[\s\S]*\.appointment-booking-card \{ padding: 15px/);
  assert.match(styles, /\.schedule-create-form \.admin-form-grid-three \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.match(styles, /\.schedule-window-item > div:last-child \{ width: 100%; justify-content: space-between; \}/);
});

test("department directory gets full-width layout at normal desktop widths", () => {
  assert.match(styles, /@media \(max-width: 1600px\)[\s\S]*\.medical-department-layout \{ grid-template-columns: minmax\(0, 1fr\); \}/);
});
