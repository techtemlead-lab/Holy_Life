import { db } from "@/lib/db";
import { slugifyWithFallback } from "@/lib/learning/validation";

async function uniqueInstructorSlug(baseName: string): Promise<string> {
  const baseSlug = slugifyWithFallback(baseName, "instructor").slice(0, 72);
  let candidate = baseSlug;
  let suffix = 1;
  while (await db.instructorProfile.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    suffix += 1;
    const suffixText = `-${suffix}`;
    candidate = `${baseSlug.slice(0, 80 - suffixText.length)}${suffixText}`;
  }
  return candidate;
}

export async function ensureInstructorProfileForDoctor(
  doctorProfileId: string,
): Promise<string | null> {
  const doctor = await db.doctorProfile.findUnique({
    where: { id: doctorProfileId },
    select: {
      id: true,
      userId: true,
      name: true,
      nameBn: true,
      slug: true,
      designation: true,
      designationBn: true,
      specialization: true,
      specializationBn: true,
      bio: true,
      bioBn: true,
      email: true,
      phone: true,
      imageUrl: true,
    },
  });
  if (!doctor) return null;

  if (doctor.userId) {
    const byUser = await db.instructorProfile.findUnique({
      where: { userId: doctor.userId },
      select: { id: true },
    });
    if (byUser) return byUser.id;
  }

  if (doctor.email) {
    const byEmail = await db.instructorProfile.findFirst({
      where: { email: { equals: doctor.email, mode: "insensitive" } },
      select: { id: true, userId: true },
    });
    if (byEmail) {
      if (!byEmail.userId && doctor.userId) {
        await db.instructorProfile.update({
          where: { id: byEmail.id },
          data: { userId: doctor.userId },
        });
      }
      return byEmail.id;
    }
  }

  const slug = await uniqueInstructorSlug(doctor.name || doctor.slug);
  const created = await db.instructorProfile.create({
    data: {
      userId: doctor.userId ?? null,
      name: doctor.name,
      nameBn: doctor.nameBn,
      slug,
      title: doctor.designation || doctor.specialization,
      titleBn: doctor.designationBn || doctor.specializationBn,
      bio: doctor.bio,
      bioBn: doctor.bioBn,
      expertise: doctor.specialization ? [doctor.specialization] : [],
      expertiseBn: doctor.specializationBn ? [doctor.specializationBn] : [],
      photoUrl: doctor.imageUrl,
      email: doctor.email,
      phone: doctor.phone,
      isActive: true,
    },
    select: { id: true },
  });

  return created.id;
}

export async function ensureInstructorProfileForUser(userId: string): Promise<string | null> {
  const existing = await db.instructorProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (existing) return existing.id;

  const doctor = await db.doctorProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!doctor) return null;

  return ensureInstructorProfileForDoctor(doctor.id);
}

export async function resolveCourseInstructorId(
  rawInstructorValue: string | null,
  sessionUser: { id: string; isDoctor: boolean },
): Promise<string | null> {
  const trimmed = rawInstructorValue?.trim() ?? "";

  if (trimmed.startsWith("doctor:")) {
    const doctorId = trimmed.slice("doctor:".length).trim();
    if (!doctorId) return null;
    return ensureInstructorProfileForDoctor(doctorId);
  }

  if (trimmed === "__self_doctor__") {
    return ensureInstructorProfileForUser(sessionUser.id);
  }

  if (!trimmed) {
    if (sessionUser.isDoctor) {
      return ensureInstructorProfileForUser(sessionUser.id);
    }
    return null;
  }

  return trimmed;
}
