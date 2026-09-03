import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("src/app/admin/healthcare/doctors/[doctorId]/page.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

test("V11.35.4 removes the squeezed two-column appointment metadata layout", () => {
  assert.match(page, /className="doctor-profile-appointment-item"/);
  assert.match(page, /className="doctor-profile-appointment-copy"/);
  assert.match(page, /className="doctor-profile-appointment-footer"/);
  assert.match(css, /\.doctor-profile-appointment-item\s*\{[\s\S]*?display:\s*grid;[\s\S]*?gap:\s*7px;/);
  assert.doesNotMatch(page, /className="compact-list-item"/);
  assert.doesNotMatch(css, /doctor-profile-appointment-list \.compact-list-item > div:last-child/);
});

test("V11.35.4 keeps recent appointments navigable without call or callback controls", () => {
  assert.match(page, /href=\{`\/admin\/healthcare\/appointments\/\$\{appointment\.id\}`\}/);
  assert.match(page, /aria-label=\{`Open appointment \$\{appointment\.code\} for \$\{appointment\.patientName\}`\}/);
  assert.match(page, /className="doctor-profile-appointment-open">Open<\/span>/);
  assert.doesNotMatch(page, /href=\{?['"`]tel:/i);
  assert.doesNotMatch(page, />\s*(Call|Call back|Callback)\s*</i);
});

test("V11.35.4 lets long names and codes wrap safely inside the doctor sidebar", () => {
  assert.match(css, /\.doctor-profile-appointment-copy strong\s*\{[\s\S]*?overflow-wrap:\s*anywhere;/);
  assert.match(css, /\.doctor-profile-appointment-copy span\s*\{[\s\S]*?overflow-wrap:\s*anywhere;/);
  assert.match(css, /\.doctor-profile-appointment-footer\s*\{[\s\S]*?flex-wrap:\s*wrap;/);
  assert.match(css, /\.doctor-profile-appointment-open\s*\{[\s\S]*?margin-left:\s*auto;/);
});
