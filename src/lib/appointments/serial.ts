import type { Prisma } from "@/generated/prisma/client";

export async function nextAppointmentSerialNumber(
  tx: Prisma.TransactionClient,
  doctorId: string,
  appointmentDate: Date,
  excludeAppointmentId?: string,
): Promise<number> {
  const result = await tx.appointment.aggregate({
    where: {
      doctorId,
      appointmentDate,
      ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
    },
    _max: { serialNumber: true },
  });

  return (result._max.serialNumber ?? 0) + 1;
}
