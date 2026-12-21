import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("doctor visiting fee API enforces origin, RBAC, own-doctor isolation, validation, revalidation, and audit log", () => {
  const route = read("src/app/api/admin/healthcare/doctors/[doctorId]/fees/route.ts");

  assert.match(route, /assertSameOrigin\(request\)/);
  assert.match(route, /getCurrentSession\(\)/);
  assert.match(route, /healthcare\.doctors\.doctor\.edit/);
  assert.match(route, /healthcare\.doctors\.schedule\.manage/);
  assert.match(route, /doctorAccessWhere\(session\.user, permissionKey\)/);
  assert.match(route, /status: \{ not: "ARCHIVED" \}/);
  assert.match(route, /MAX_FEE_BDT = 100_000/);
  assert.match(route, /consultationFee,/);
  assert.match(route, /followUpFee,/);
  assert.match(route, /targetType: "DoctorConsultationFee"/);
  assert.match(route, /revalidatePath\("\/appointment"\)/);
  assert.match(route, /revalidatePath\("\/admin"\)/);
  assert.match(route, /revalidatePath\("\/admin\/healthcare\/schedules"\)/);
});

test("DoctorVisitingFeeCard is mounted on both Doctor Dashboard and Doctor Schedules pages", () => {
  const card = read("src/components/clinical/doctor-visiting-fee-card.tsx");
  const adminPage = read("src/app/admin/page.tsx");
  const schedulesPage = read("src/app/admin/healthcare/schedules/page.tsx");

  assert.match(card, /export function DoctorVisitingFeeCard/);
  assert.match(card, /\/api\/admin\/healthcare\/doctors\/\$\{encodeURIComponent\(doctorId\)\}\/fees/);
  assert.match(card, /!text-white/);
  assert.match(card, /name="consultationFee"/);
  assert.match(card, /name="followUpFee"/);

  assert.match(adminPage, /<DoctorVisitingFeeCard/);
  assert.match(adminPage, /doctorOwnProfile\.consultationFee/);
  assert.match(schedulesPage, /<DoctorVisitingFeeCard/);
  assert.match(schedulesPage, /selectedDoctor\.consultationFee/);
});
