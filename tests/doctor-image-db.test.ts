import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("doctor photos are modeled as PostgreSQL bytea records", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260817162000_doctor_profile_image_db/migration.sql");
  assert.match(schema, /model DoctorProfileImage/);
  assert.match(schema, /data\s+Bytes\s+@db\.ByteA/);
  assert.match(schema, /profileImage\s+DoctorProfileImage\?/);
  assert.match(migration, /"data" BYTEA NOT NULL/);
  assert.match(migration, /ON DELETE CASCADE/);
});

test("doctor form accepts either URL import or file upload while keeping database-backed delivery", () => {
  const form = read("src/components/appointments/doctor-form.tsx");
  const field = read("src/components/appointments/doctor-image-field.tsx");
  assert.match(form, /encType="multipart\/form-data"/);
  assert.match(form, /<DoctorImageField/);
  assert.match(field, /name="profileImageUrl"/);
  assert.match(field, /name="profileImage"/);
  assert.match(field, /accept="image\/jpeg,image\/png,image\/webp"/);
  assert.match(field, /name="removeProfileImage"/);
  assert.match(field, /Max 2 MB/);
});

test("image validation checks size, MIME type, signatures, and managed URL imports", () => {
  const doctorHelper = read("src/lib/appointments/doctor-image.ts");
  const managedHelper = read("src/lib/media/managed-image.ts");
  assert.match(doctorHelper, /2 \* 1024 \* 1024/);
  assert.match(doctorHelper, /profileImageUrl/);
  assert.match(doctorHelper, /profileImage/);
  assert.match(managedHelper, /image\/jpeg/);
  assert.match(managedHelper, /image\/png/);
  assert.match(managedHelper, /image\/webp/);
  assert.match(managedHelper, /0xff/);
  assert.match(managedHelper, /RIFF/);
  assert.match(managedHelper, /WEBP/);
  assert.match(managedHelper, /Image URL must use HTTPS/);
  assert.match(managedHelper, /Private or local image URLs are not allowed/);
  assert.match(managedHelper, /data:\s*Uint8Array<ArrayBuffer>/);
});

test("create and update routes persist Doctor images as database bytes instead of external imageUrl values", () => {
  const create = read("src/app/api/admin/healthcare/doctors/route.ts");
  const update = read("src/app/api/admin/healthcare/doctors/[doctorId]/route.ts");
  for (const source of [create, update]) {
    assert.match(source, /request\.formData\(\)/);
    assert.match(source, /readDoctorProfileImage/);
    assert.doesNotMatch(source, /formText\(form, "imageUrl"/);
  }
  assert.match(create, /doctorProfileImage\.create/);
  assert.match(update, /doctorProfileImage\.upsert/);
  assert.match(update, /doctorProfileImage\.deleteMany/);
});

test("internal image endpoint protects inactive profiles and prevents content sniffing", () => {
  const route = read("src/app/api/doctors/[doctorId]/image/route.ts");
  assert.match(route, /status === "ACTIVE"/);
  assert.match(route, /healthcare\.doctors\.doctor\.view/);
  assert.match(route, /doctorAccessWhere/);
  assert.match(route, /X-Content-Type-Options/);
  assert.match(route, /no-store/);
});

test("doctor avatars render only database-backed internal image URLs", () => {
  const ui = read("src/components/appointments/appointment-ui.tsx");
  assert.match(ui, /startsWith\("\/api\/doctors\/"\)/);
  assert.match(ui, /databaseImageUrl/);
});

test("doctor image validator accepts a real PNG signature and rejects disguised content", async () => {
  // @ts-ignore -- Node --experimental-strip-types executes this TypeScript source directly in the regression test.
  const { readDoctorProfileImage } = await import("../src/lib/appointments/doctor-image.ts");

  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const validForm = new FormData();
  validForm.set("profileImage", new File([pngBytes], "doctor.png", { type: "image/png" }));
  const valid = await readDoctorProfileImage(validForm);
  assert.equal(valid.error, null);
  assert.equal(valid.image?.mimeType, "image/png");
  assert.equal(valid.image?.fileName, "doctor.png");

  const fakeForm = new FormData();
  fakeForm.set("profileImage", new File([new Uint8Array([1, 2, 3, 4])], "fake.png", { type: "image/png" }));
  const fake = await readDoctorProfileImage(fakeForm);
  assert.match(fake.error ?? "", /does not match/i);
  assert.equal(fake.image, null);
});
