import type { AppointmentStatus, Prisma } from "@/generated/prisma/client";

export const CLINICAL_VISIT_STATUSES = ["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"] as const satisfies readonly AppointmentStatus[];

export function isClinicalVisitStatus(status: AppointmentStatus): boolean {
  return CLINICAL_VISIT_STATUSES.includes(status as (typeof CLINICAL_VISIT_STATUSES)[number]);
}

export const clinicalVisitWhere = {
  OR: [
    { status: { in: [...CLINICAL_VISIT_STATUSES] } },
    { clinicalEncounter: { isNot: null } },
    { vitals: { some: {} } },
    { prescriptions: { some: { status: { not: "VOIDED" } } } },
  ],
} satisfies Prisma.AppointmentWhereInput;
