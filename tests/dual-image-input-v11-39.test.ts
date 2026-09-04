import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const managed = read("src/lib/media/managed-image.ts");

const formSources = [
  "src/app/admin/commerce/products/create/page.tsx",
  "src/app/admin/commerce/products/[productId]/page.tsx",
  "src/app/admin/commerce/products/categories/create/page.tsx",
  "src/app/admin/commerce/products/categories/page.tsx",
  "src/app/admin/commerce/products/brands/create/page.tsx",
  "src/app/admin/commerce/products/brands/page.tsx",
  "src/app/admin/learning/courses/create/page.tsx",
  "src/app/admin/learning/courses/[courseId]/page.tsx",
  "src/app/admin/learning/courses/instructors/page.tsx",
  "src/app/admin/website/blog/create/page.tsx",
  "src/app/admin/website/blog/[postId]/page.tsx",
  "src/app/admin/website/media/page.tsx",
];

const routeSources = [
  "src/app/api/admin/commerce/products/route.ts",
  "src/app/api/admin/commerce/products/[productId]/route.ts",
  "src/app/api/admin/commerce/categories/route.ts",
  "src/app/api/admin/commerce/categories/[categoryId]/route.ts",
  "src/app/api/admin/commerce/brands/route.ts",
  "src/app/api/admin/commerce/brands/[brandId]/route.ts",
  "src/app/api/admin/learning/courses/route.ts",
  "src/app/api/admin/learning/courses/[courseId]/route.ts",
  "src/app/api/admin/learning/instructors/route.ts",
  "src/app/api/admin/learning/instructors/[instructorId]/route.ts",
  "src/app/api/admin/website/blog/route.ts",
  "src/app/api/admin/website/blog/[postId]/route.ts",
];

test("V11.39 exposes URL and device-upload image choices across managed image surfaces", () => {
  const combined = formSources.map(read).join("\n");
  for (const field of ["imageFile", "logoFile", "thumbnailFile", "photoFile", "coverImageFile", "mediaFile"]) {
    assert.match(combined, new RegExp(`name=["']${field}["']`));
  }
  assert.match(combined, /name="imageUrl"/);
  assert.match(combined, /name="logoUrl"/);
  assert.match(combined, /name="thumbnailUrl"/);
  assert.match(combined, /name="photoUrl"/);
  assert.match(combined, /name="coverImageUrl"/);
  assert.match(combined, /encType="multipart\/form-data"/);
  assert.match(combined, /image\/jpeg,image\/png,image\/webp/);
});

test("V11.39 imports product, catalog, learning, and Blog images into database-backed media", () => {
  for (const path of routeSources) {
    const source = read(path);
    assert.match(source, /readManagedImageSelection/);
    assert.match(source, /persistPublicManagedImage/);
  }
  assert.match(managed, /storedMediaAsset\.create/);
  assert.match(managed, /storedMediaAsset\.findFirst/);
  assert.match(managed, /\/api\/media\//);
});

test("V11.39 keeps URL import bounded and rejects ambiguous or private image sources", () => {
  assert.match(managed, /MANAGED_IMAGE_MAX_BYTES = 5 \* 1024 \* 1024/);
  assert.match(managed, /Use either Image URL or Upload photo, not both/);
  assert.match(managed, /Remove the current image or choose a replacement, not both/);
  assert.match(managed, /Image URL must use HTTPS without embedded credentials/);
  assert.match(managed, /Private or local image URLs are not allowed/);
  assert.match(managed, /FETCH_TIMEOUT_MS = 10_000/);
  assert.match(managed, /MAX_REDIRECTS = 3/);
  assert.match(managed, /image\/jpeg/);
  assert.match(managed, /image\/png/);
  assert.match(managed, /image\/webp/);
  assert.match(managed, /0xff/);
  assert.match(managed, /RIFF/);
  assert.match(managed, /WEBP/);
});

test("V11.39 preserves current images on edit unless replace or remove is explicit", () => {
  const product = read("src/app/api/admin/commerce/products/[productId]/route.ts");
  const category = read("src/app/api/admin/commerce/categories/[categoryId]/route.ts");
  const brand = read("src/app/api/admin/commerce/brands/[brandId]/route.ts");
  const course = read("src/app/api/admin/learning/courses/[courseId]/route.ts");
  const instructor = read("src/app/api/admin/learning/instructors/[instructorId]/route.ts");
  const blog = read("src/app/api/admin/website/blog/[postId]/route.ts");
  assert.match(product, /imageSelection\.action === "remove"/);
  for (const source of [category, brand, course, instructor, blog]) {
    assert.match(source, /imageSelection\.action === "replace"/);
    assert.match(source, /imageSelection\.action === "remove"/);
  }
});

test("V11.39 lets Doctor profiles use URL or upload while keeping protected database bytes", () => {
  const field = read("src/components/appointments/doctor-image-field.tsx");
  const helper = read("src/lib/appointments/doctor-image.ts");
  const create = read("src/app/api/admin/healthcare/doctors/route.ts");
  const update = read("src/app/api/admin/healthcare/doctors/[doctorId]/route.ts");
  assert.match(field, /name="profileImageUrl"/);
  assert.match(field, /name="profileImage"/);
  assert.match(helper, /readManagedImageSelection/);
  assert.match(helper, /maxBytes: DOCTOR_IMAGE_MAX_BYTES/);
  assert.match(create, /doctorProfileImage\.create/);
  assert.match(update, /doctorProfileImage\.upsert/);
  assert.match(update, /doctorProfileImage\.deleteMany/);
  assert.doesNotMatch(create, /formText\(form, "imageUrl"/);
  assert.doesNotMatch(update, /formText\(form, "imageUrl"/);
});
