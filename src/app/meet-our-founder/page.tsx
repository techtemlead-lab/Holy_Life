import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import {
  MeetOurFounderView,
  type FounderDoctorData,
} from "@/components/public/meet-our-founder-view";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { pickLocalized } from "@/lib/cms/site-content";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const siteContent = await getWebsiteContent();
  const name = pickLocalized("en", siteContent.meetOurFounder.name, "Dr. Kawsar Ahmed");
  const role = pickLocalized("en", siteContent.meetOurFounder.role, "Founder & CEO");
  const bio = pickLocalized(
    "en",
    siteContent.meetOurFounder.bio,
    "Meet the founder and clinical leadership behind Holy Life.",
  );
  return {
    title: `Meet Our Founder — ${name} (${role})`,
    description: bio.slice(0, 160),
    alternates: { canonical: "/about-dr-kawsar-ahmed" },
  };
}

export default async function MeetOurFounderPage() {
  const [{ locale }, branding, siteContent, doctorRow] = await Promise.all([
    getUiPreferences(),
    getWebsiteBranding(),
    getWebsiteContent(),
    db.doctorProfile
      .findFirst({
        where: { OR: [{ slug: "dr-kawsar-ahmed" }, { code: "DOC-0001" }] },
        include: {
          department: true,
          schedules: {
            where: { isActive: true },
            orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
          },
        },
      })
      .catch(() => null),
  ]);

  const doctor: FounderDoctorData = doctorRow
    ? {
        slug: doctorRow.slug,
        name: doctorRow.name,
        nameBn: doctorRow.nameBn,
        qualifications: doctorRow.qualifications,
        qualificationsBn: doctorRow.qualificationsBn,
        specialization: doctorRow.specialization,
        specializationBn: doctorRow.specializationBn,
        bio: doctorRow.bio,
        bioBn: doctorRow.bioBn,
        location: doctorRow.location,
        locationBn: doctorRow.locationBn,
        imageUrl: doctorRow.imageUrl,
        phone: doctorRow.phone,
        experienceYears: doctorRow.experienceYears,
        consultationFee: Number(doctorRow.consultationFee),
        departmentName: doctorRow.department?.name ?? null,
        departmentNameBn: doctorRow.department?.nameBn ?? null,
        schedules: doctorRow.schedules.map((s) => ({
          id: s.id,
          weekday: s.weekday,
          startTime: s.startTime,
          endTime: s.endTime,
          consultationMode: s.consultationMode,
        })),
      }
    : null;

  return (
    <PublicShell>
      <MeetOurFounderView
        branding={branding}
        doctor={doctor}
        founder={siteContent.meetOurFounder}
        legacyPageHeaders={siteContent.pageHeaders}
        locale={locale}
      />
    </PublicShell>
  );
}
