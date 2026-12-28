import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildUniqueDoctorSlug,
  nextDoctorCodeFromExisting,
} from "../src/lib/appointments/doctor-account";

const read = (filePath: string) => readFileSync(filePath, "utf8");

test("nextDoctorCodeFromExisting increments the highest DOC-XXXX code safely", () => {
  assert.equal(nextDoctorCodeFromExisting([]), "DOC-0001");
  assert.equal(nextDoctorCodeFromExisting(["CUSTOM-99", "doc-0007", "DOC-0012"]), "DOC-0013");
});

test("buildUniqueDoctorSlug preserves free slug and deduplicates collisions", () => {
  assert.equal(buildUniqueDoctorSlug("dr-shaon-miah", new Set()), "dr-shaon-miah");
  assert.equal(
    buildUniqueDoctorSlug("dr-shaon-miah", new Set(["dr-shaon-miah"])),
    "dr-shaon-miah-2",
  );
  assert.equal(
    buildUniqueDoctorSlug("dr-shaon-miah", new Set(["dr-shaon-miah", "dr-shaon-miah-2"])),
    "dr-shaon-miah-3",
  );
});

test("schedules page auto-links or provisions doctor profile for unlinked DOCTOR users", () => {
  const src = read("src/app/admin/healthcare/schedules/page.tsx");
  assert.match(src, /ensureDoctorProfileForUser\(session\.user\)/);
  assert.match(src, /doctors\.length === 0 && isDoctorUser\(session\.user\)/);
});

test("admin management and invitation acceptance auto-sync doctor profiles for DOCTOR role", () => {
  for (const routePath of [
    "src/app/api/super-admin/admins/route.ts",
    "src/app/api/super-admin/admins/[userId]/route.ts",
    "src/app/api/admin-invitation/accept/route.ts",
  ]) {
    const src = read(routePath);
    assert.match(src, /ensureDoctorProfileForUser\(/);
    assert.match(src, /"DOCTOR"/);
  }
});

test("all 4 schedule and availability mutation routes invalidate healthcare doctors cache", () => {
  for (const routePath of [
    "src/app/api/admin/healthcare/schedules/route.ts",
    "src/app/api/admin/healthcare/schedules/[scheduleId]/delete/route.ts",
    "src/app/api/admin/healthcare/availability/route.ts",
    "src/app/api/admin/healthcare/availability/[overrideId]/delete/route.ts",
  ]) {
    const src = read(routePath);
    assert.match(src, /invalidateHealthcareDoctorsCache\(/);
  }
});

test("doctor schedule selector has explicit id and name attributes and empty option", () => {
  const src = read("src/components/appointments/doctor-schedule-selector.tsx");
  assert.match(src, /id="schedule-doctor-select"/);
  assert.match(src, /name="doctorId"/);
  assert.match(src, /No doctors available/);
});
