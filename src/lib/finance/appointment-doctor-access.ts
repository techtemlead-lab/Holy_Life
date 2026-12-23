import { db } from "@/lib/db";

export async function isAssignedDoctorForAppointment(
  userId: string,
  appointmentId: string,
): Promise<boolean> {
  if (!userId || !appointmentId) return false;
  const match = await db.appointment.findFirst({
    where: {
      id: appointmentId,
      doctor: { userId },
    },
    select: { id: true },
  });
  return Boolean(match);
}
