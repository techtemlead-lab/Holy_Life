import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  invalidateHealthcareDoctorsCache,
  resolveDoctorSlug,
} from "../src/lib/appointments/queries";
import {
  CACHE_TAGS,
  cachedQuery,
  resetRuntimeCacheForTests,
} from "../src/lib/cache/runtime-cache";

const read = (path: string) => readFileSync(path, "utf8");

test("resolveDoctorSlug prefers explicit slug, then English name, then doctor code fallback", () => {
  assert.equal(resolveDoctorSlug("Dr. Custom Slug!", "Dr. Ignore Name", "DOC-0010"), "dr-custom-slug");
  assert.equal(resolveDoctorSlug("", "Dr. Ayesha Rahman", "DOC-0011"), "dr-ayesha-rahman");
  assert.equal(resolveDoctorSlug("   ", "ডা. রহিম উদ্দিন", "DOC-0012"), "doc-0012");
});

test("invalidateHealthcareDoctorsCache clears cached doctor listings immediately", async () => {
  resetRuntimeCacheForTests();
  let calls = 0;
  const load = () =>
    cachedQuery(
      "healthcare:doctors:all",
      { ttlMs: 60_000, tags: [CACHE_TAGS.healthcareDoctors], allowInTest: true },
      async () => {
        calls += 1;
        return [{ id: `doc-${calls}` }];
      },
    );

  const first = await load();
  const second = await load();
  assert.equal(calls, 1);
  assert.deepEqual(first, second);

  const removed = invalidateHealthcareDoctorsCache({
    slug: "dr-new-doctor",
    previousSlug: "dr-old-doctor",
    doctorId: "doc-1",
  });
  assert.equal(removed, 1);

  const third = await load();
  assert.equal(calls, 2);
  assert.deepEqual(third, [{ id: "doc-2" }]);
});

test("all doctor and department mutations invalidate healthcareDoctors cache for /our-expertise", () => {
  const createDoctor = read("src/app/api/admin/healthcare/doctors/route.ts");
  assert.match(createDoctor, /resolveDoctorSlug/);
  assert.match(createDoctor, /invalidateHealthcareDoctorsCache\(/);

  const updateDoctor = read("src/app/api/admin/healthcare/doctors/[doctorId]/route.ts");
  assert.match(updateDoctor, /previousSlug:\s*existing\.slug/);
  assert.match(updateDoctor, /invalidateHealthcareDoctorsCache\(/);

  const archiveDoctor = read("src/app/api/admin/healthcare/doctors/[doctorId]/archive/route.ts");
  assert.match(archiveDoctor, /invalidateHealthcareDoctorsCache\(/);

  const feesDoctor = read("src/app/api/admin/healthcare/doctors/[doctorId]/fees/route.ts");
  assert.match(feesDoctor, /invalidateCacheTags\(CACHE_TAGS\.healthcareDoctors\)/);

  const clinicService = read("src/lib/finance/clinic-service.ts");
  assert.match(clinicService, /invalidateCacheTags\(CACHE_TAGS\.healthcareDoctors\)/);

  for (const deptRoute of [
    "src/app/api/admin/healthcare/departments/route.ts",
    "src/app/api/admin/healthcare/departments/[departmentId]/route.ts",
    "src/app/api/admin/healthcare/departments/[departmentId]/archive/route.ts",
    "src/app/api/admin/healthcare/departments/[departmentId]/restore/route.ts",
  ]) {
    assert.match(read(deptRoute), /invalidateHealthcareDoctorsCache\(/);
  }
});
