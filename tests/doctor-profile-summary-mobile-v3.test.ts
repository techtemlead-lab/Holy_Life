import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const detailPage = readFileSync("src/app/admin/healthcare/doctors/[doctorId]/page.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("doctor detail page has a route-specific overflow containment wrapper", () => {
  assert.match(detailPage, /className="[^"]*\bdoctor-profile-detail-page\b[^"]*"/);
  assert.match(css, /\.doctor-profile-detail-page\s*\{[\s\S]*?overflow-x:\s*clip;/);
});

test("doctor profile columns collapse to one bounded column on tablet and mobile", () => {
  assert.match(
    css,
    /@media \(max-width:\s*1024px\)[\s\S]*?\.doctor-profile-detail-page \.content-grid\.content-grid-main\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s*!important;/,
  );
  assert.match(
    css,
    /\.doctor-profile-detail-page \.section-card-body,[\s\S]*?\.doctor-profile-detail-page \.doctor-admin-summary > div > span\s*\{[\s\S]*?max-width:\s*100%;/,
  );
});

test("mobile doctor summary rows keep label and value inside the same viewport row", () => {
  assert.match(
    css,
    /@media \(max-width:\s*760px\)[\s\S]*?\.doctor-profile-detail-page \.doctor-admin-summary > div > span\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\) auto !important;/,
  );
  assert.match(
    css,
    /\.doctor-profile-detail-page \.doctor-admin-summary > div > span > strong\s*\{[\s\S]*?justify-self:\s*end;[\s\S]*?text-align:\s*right;/,
  );
});
