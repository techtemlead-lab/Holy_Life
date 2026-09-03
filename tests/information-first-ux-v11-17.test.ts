import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path: string): string {
  return readFileSync(path, "utf8");
}

test("V11.17 removes visible shared page-header helper copy without deleting accessible context", () => {
  const panelUi = source("src/components/ui/panel-ui.tsx");
  assert.match(panelUi, /<span className="sr-only">\{eyebrow\}<\/span>/);
  assert.match(panelUi, /<p className="sr-only">\{description\}<\/p>/);
  assert.doesNotMatch(panelUi, /<span className="page-eyebrow">\{eyebrow\}<\/span>/);
});

test("V11.17 removes public brand taglines and footer marketing copy", () => {
  const shell = source("src/components/layout/public-shell.tsx");
  assert.doesNotMatch(shell, /branding\.tagline/);
  assert.doesNotMatch(shell, /public\.footerDescription/);
});

test("V11.17 keeps public catalog pages action and data first", () => {
  const shop = source("src/app/shop/page.tsx");
  assert.match(shop, /information-first-hero/);
  assert.doesNotMatch(shop, /commerce\.shopTitle/);
  assert.doesNotMatch(shop, /commerce\.shopDescription/);
  assert.doesNotMatch(shop, /commerce-hero-showcase/);

  const courses = source("src/app/courses/page.tsx");
  assert.match(courses, /information-first-hero/);
  assert.doesNotMatch(courses, /learning\.heroTitle/);
  assert.doesNotMatch(courses, /learning\.heroDescription/);
  assert.doesNotMatch(courses, /learning-hero-showcase/);
});

test("V11.17 makes doctor and appointment landing areas data first", () => {
  const appointment = source("src/app/appointment/page.tsx");
  assert.match(appointment, /information-first-stat/);
  assert.doesNotMatch(appointment, /appointment\.heroTitle/);
  assert.doesNotMatch(appointment, /appointment\.heroDescription/);
  assert.doesNotMatch(appointment, /appointment-trust-card/);
  assert.doesNotMatch(appointment, /appointment\.clinicalTeamDescription/);

  const doctors = source("src/app/our-expertise/page.tsx");
  assert.match(doctors, /information-first-stat/);
  assert.doesNotMatch(doctors, /doctors\.description/);
});

test("V11.17 removes catalog-card explanatory paragraphs while preserving decision data", () => {
  const productCard = source("src/components/commerce/product-card.tsx");
  assert.doesNotMatch(productCard, /<p>\{description\}<\/p>/);
  assert.match(productCard, /commerce-price-row/);
  assert.match(productCard, /commerce-rating/);

  const courseCard = source("src/components/learning/course-card.tsx");
  assert.doesNotMatch(courseCard, /<p>\{description\}<\/p>/);
  assert.match(courseCard, /learning-course-stats/);
  assert.match(courseCard, /learning-course-footer/);
});

test("V11.17 removes redundant workspace and auth marketing copy", () => {
  const panelShell = source("src/components/layout/panel-shell.tsx");
  assert.doesNotMatch(panelShell, /className="sidebar-context"/);
  assert.match(panelShell, /<span className="sr-only">\{subtitle\}<\/span>/);

  const authShell = source("src/components/auth/auth-shell.tsx");
  assert.doesNotMatch(authShell, /auth-feature-list/);
  assert.doesNotMatch(authShell, /auth\.brandDescription/);
  assert.match(authShell, /<p className="sr-only">\{description\}<\/p>/);
});

test("V11.17 home quick access is concise and decorative confidence copy is removed", () => {
  const home = source("src/components/home/home-experience.tsx");
  assert.doesNotMatch(home, /home-confidence-section/);
  assert.doesNotMatch(home, /item\.description/);
  assert.doesNotMatch(home, /item\.eyebrow/);
  assert.match(home, /home-quick-grid/);
});

test("V11.17 includes responsive information-first styling", () => {
  const css = source("src/app/globals.css");
  assert.match(css, /\.information-first-hero/);
  assert.match(css, /\.information-first-actions/);
  assert.match(css, /\.information-first-stat/);
  assert.match(css, /@media \(max-width: 760px\)/);
});
