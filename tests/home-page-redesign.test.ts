import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("Home page delivers polished Shukhee-inspired carousel, photo service tiles, distinct specialty icons, trust band, floating consult, how-it-works, and FAQ", () => {
  const page = read("src/app/page.tsx");
  const renderer = read("src/components/cms/public-page-renderer.tsx");
  const carousel = read("src/components/home/home-hero-carousel.tsx");
  const howItWorks = read("src/components/home/home-how-it-works.tsx");
  const floating = read("src/components/home/home-floating-consult.tsx");
  const experience = read("src/components/home/home-experience.tsx");
  const css = read("src/app/globals.css");

  assert.match(page, /excludeSectionKeys=\{\["about", "solution", "why", "audience"\]\}/);
  assert.match(page, /hideFinalCta/);
  assert.match(page, /homeHeroMode/);
  assert.match(page, /insertBeforeFinalCta=\{<HomeExperience \/>\}/);

  assert.match(renderer, /<HomeHeroCarousel/);
  assert.match(carousel, /Online & In-Clinic/);
  assert.match(carousel, /\/home-hero-clinic\.jpg/);
  assert.match(carousel, /#0D9488/);
  assert.match(carousel, /#F7F5EF/);
  assert.match(carousel, /Verified Specialists/);
  assert.match(carousel, /Consultations/);
  assert.match(carousel, /Academy/);
  assert.match(carousel, /HealthStore/);
  assert.match(carousel, /max-w-\[1440px\]/);

  assert.match(howItWorks, /How Holy Life Works/);
  assert.match(howItWorks, /Step \{current\.num\}\/05/);

  assert.match(floating, /Live Doctors/);
  assert.match(floating, /\/home\/service-doctor\.jpg/);
  assert.match(floating, /Book Now/);

  assert.match(experience, /home-quick-grid/);
  assert.match(experience, /\/home\/service-doctor\.jpg/);
  assert.match(experience, /\/home\/service-courses\.jpg/);
  assert.match(experience, /\/home\/service-shop\.jpg/);
  assert.match(experience, /\/home\/service-portal\.jpg/);
  assert.match(experience, /\/home\/trust-care\.jpg/);
  assert.match(experience, /getSpecialtyMeta/);
  assert.match(experience, /Consult online/);
  assert.match(experience, /db\.medicalDepartment/);
  assert.match(experience, /What specialty do you want\?/);
  assert.match(experience, /Trending Healthy Products/);
  assert.match(experience, /Your Trusted Healthcare Partner/);
  assert.match(experience, /<HomeHowItWorks/);
  assert.match(experience, /<HomeFloatingConsult/);
  assert.match(experience, /Frequently asked questions/);
  assert.match(experience, /doctorId=\$\{encodeURIComponent\(doctor\.id\)\}/);
  assert.match(experience, /style=\{\{ color: "#ffffff", backgroundColor: "#0D9488" \}\}/);

  assert.match(css, /\.public-header-v20 \.public-primary-button[\s\S]*background:\s*#0d9488/);

  assert.doesNotMatch(experience, /item\.description/);
  assert.doesNotMatch(experience, /item\.eyebrow/);
  assert.doesNotMatch(experience, /home-confidence-section/);
});
