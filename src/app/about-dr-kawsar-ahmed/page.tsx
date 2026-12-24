import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon, type IconName } from "@/components/ui/icon";
import { formatDisplayTime } from "@/lib/appointments/time";
import { formatMoney } from "@/lib/commerce/money";
import { getWebsiteBranding } from "@/lib/cms/queries";
import { pickLocalized } from "@/lib/cms/site-content";
import { getWebsiteContent } from "@/lib/cms/site-content-service";
import { db } from "@/lib/db";
import { getUiPreferences } from "@/lib/i18n/server";
import { isPlaceholderOrAgencyPhone } from "@/lib/launch/status";
import { buildWhatsAppClickToChatUrl, normalizeWhatsAppPhone } from "@/lib/messaging/whatsapp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About Dr. Kawsar Ahmed — Founder & CEO",
  description:
    "Meet Dr. Kawsar Ahmed, Founder & CEO of Holy Life, leading preventive healthcare, lifestyle medicine, nutrition, and integrated wellness in Bangladesh.",
};

const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_BN = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];

const CARE_PILLARS: Array<{
  icon: IconName;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
}> = [
  {
    icon: "shield",
    titleEn: "Preventive Healthcare",
    titleBn: "প্রতিরোধমূলক স্বাস্থ্যসেবা",
    descEn: "Early risk detection for diabetes, hypertension, obesity, and lifestyle-related NCDs before complications begin.",
    descBn: "ডায়াবেটিস, উচ্চ রক্তচাপ, স্থূলতা ও জীবনধারা-সংক্রান্ত রোগ জটিল হওয়ার আগেই প্রাথমিক ঝুঁকি শনাক্তকরণ।",
  },
  {
    icon: "heart",
    titleEn: "Lifestyle Medicine",
    titleBn: "লাইফস্টাইল মেডিসিন",
    descEn: "Evidence-based care combining sleep, stress management, habit building, and structured follow-up.",
    descBn: "ঘুম, মানসিক চাপ নিয়ন্ত্রণ, স্বাস্থ্যকর অভ্যাস গঠন ও নিয়মিত ফলো-আপের সমন্বয়ে প্রমাণভিত্তিক চিকিৎসা।",
  },
  {
    icon: "activity",
    titleEn: "Nutrition & Movement",
    titleBn: "পুষ্টি ও ব্যায়াম নির্দেশনা",
    descEn: "Practical Bangladeshi meal guidance and safe home-friendly fitness plans matched to real routines.",
    descBn: "বাস্তবসম্মত দেশীয় খাদ্যতালিকা এবং নিরাপদ ও কার্যকর ব্যায়াম পরিকল্পনা।",
  },
  {
    icon: "doctor",
    titleEn: "Integrated Continuous Care",
    titleBn: "সমন্বিত নিরবচ্ছিন্ন যত্ন",
    descEn: "Digital prescriptions, vitals tracking, wellness coaching, and doctor follow-ups connected in one portal.",
    descBn: "ডিজিটাল প্রেসক্রিপশন, ভাইটাল ট্র্যাকিং, ওয়েলনেস কোচিং এবং ফলো-আপ—সবকিছু এক প্ল্যাটফর্মে।",
  },
];

export default async function AboutDrKawsarAhmedPage() {
  const [{ locale }, branding, siteContent, doctor] = await Promise.all([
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

  const isBn = locale === "bn";
  const founderTitleOverride = pickLocalized(locale, siteContent.pageHeaders.founderTitle);
  const founderBioOverride = pickLocalized(locale, siteContent.pageHeaders.founderBio);
  const founderRoleLabel = pickLocalized(locale, siteContent.pageHeaders.founderRole, isBn ? "প্রতিষ্ঠাতা ও সিইও" : "Founder & CEO");
  const founderImageSrc = siteContent.pageHeaders.founderImage || doctor?.imageUrl || "";
  const name = founderTitleOverride || (isBn ? doctor?.nameBn || "ডা. কাওসার আহমেদ" : doctor?.name || "Dr. Kawsar Ahmed");
  const qualifications = isBn
    ? doctor?.qualificationsBn || doctor?.qualifications || "এমবিবিএস, লাইফস্টাইল মেডিসিন ও প্রিভেন্টিভ কেয়ার বিশেষজ্ঞ"
    : doctor?.qualifications || "MBBS, Preventive Healthcare & Lifestyle Medicine";
  const specialization = isBn
    ? doctor?.specializationBn || doctor?.specialization || "প্রিভেন্টিভ হেলথকেয়ার, মেটাবলিক ও ওয়েলনেস মেডিসিন"
    : doctor?.specialization || "Preventive Healthcare, Lifestyle Medicine & Integrated Wellness";
  const bio = founderBioOverride || (isBn
    ? doctor?.bioBn ||
      doctor?.bio ||
      "ডা. কাওসার আহমেদ Holy Life-এর প্রতিষ্ঠাতা ও প্রধান নির্বাহী কর্মকর্তা। প্রতিরোধমূলক স্বাস্থ্যসেবা, জীবনধারা পরিবর্তন, পুষ্টি, নিয়মিত ব্যায়াম এবং আধুনিক চিকিৎসাবিজ্ঞানের সমন্বয়ে দীর্ঘমেয়াদী সুস্থতা গড়ে তোলাই তাঁর লক্ষ্য।"
    : doctor?.bio ||
      "Dr. Kawsar Ahmed is the Founder & CEO of Holy Life, dedicated to reducing lifestyle-related chronic diseases through early prevention, evidence-based holistic care, personalized nutrition, movement coaching, and continuous medical follow-up.");
  const chamber = isBn
    ? doctor?.locationBn || doctor?.location || branding.address
    : doctor?.location || branding.address;
  const doctorSlug = doctor?.slug || "dr-kawsar-ahmed";
  const fee = doctor ? Number(doctor.consultationFee) : 0;

  const whatsappCandidate = branding.whatsappNumber?.trim()
    ? branding.whatsappNumber
    : doctor?.phone && !isPlaceholderOrAgencyPhone(doctor.phone)
      ? doctor.phone
      : !isPlaceholderOrAgencyPhone(branding.supportPhone)
        ? branding.supportPhone
        : "";
  const whatsappHref =
    whatsappCandidate && normalizeWhatsAppPhone(whatsappCandidate)
      ? buildWhatsAppClickToChatUrl(
          whatsappCandidate,
          isBn
            ? `হ্যালো ${branding.name}, আমি ${name}-এর কনসালটেশন সম্পর্কে জানতে চাই।`
            : `Hello ${branding.name}, I would like to inquire about a consultation with ${name}.`,
        ).toString()
      : null;

  return (
    <PublicShell>
      {/* Hero Profile Card */}
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-br from-emerald-50 via-background to-teal-50/50 dark:from-emerald-950/30 dark:via-background dark:to-background">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
          <div className="mb-6 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
            <Link className="hover:text-foreground" href="/">
              {isBn ? "হোম" : "Home"}
            </Link>
            <span>/</span>
            <Link className="hover:text-foreground" href="/about">
              {isBn ? "আমাদের সম্পর্কে" : "About"}
            </Link>
            <span>/</span>
            <span className="text-foreground">{name}</span>
          </div>

          <div className="grid items-center gap-8 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-12">
            {/* Portrait Frame */}
            <div className="mx-auto w-full max-w-[260px] lg:mx-0">
              <div className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-b from-emerald-600 to-teal-800 shadow-lg dark:border-emerald-900">
                {founderImageSrc ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img alt={name} className="h-full w-full object-cover object-top" src={founderImageSrc} />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-white">
                    <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-full border-2 border-white/40 bg-white/15 text-3xl font-bold tracking-tight">
                      KA
                    </div>
                    <strong className="text-lg font-bold">{name}</strong>
                    <span className="mt-1 text-xs text-emerald-100">
                      {founderRoleLabel}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Founder Copy */}
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-100/80 px-3 py-1 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                  <Icon name="shield" size={14} />
                  {isBn ? "প্রতিষ্ঠাতা ও প্রধান নির্বাহী · Holy Life" : "Founder & CEO · Holy Life"}
                </span>
                {doctor?.department ? (
                  <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
                    {isBn ? doctor.department.nameBn || doctor.department.name : doctor.department.name}
                  </span>
                ) : null}
              </div>

              <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.6rem]">
                  {name}
                </h1>
                <p className="mt-2 text-base font-medium text-emerald-700 dark:text-emerald-400">
                  {qualifications}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{specialization}</p>
              </div>

              <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">{bio}</p>

              {/* Quick Info Strip */}
              <div className="grid gap-3 pt-1 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-card/90 p-3.5 shadow-xs">
                  <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {isBn ? "অভিজ্ঞতা" : "Experience"}
                  </span>
                  <strong className="mt-0.5 block text-sm font-semibold text-foreground">
                    {doctor?.experienceYears
                      ? isBn
                        ? `${doctor.experienceYears}+ বছর`
                        : `${doctor.experienceYears}+ years`
                      : isBn
                        ? "অভিজ্ঞ চিকিৎসক"
                        : "Lead Physician"}
                  </strong>
                </div>
                <div className="rounded-xl border border-border bg-card/90 p-3.5 shadow-xs">
                  <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {isBn ? "কনসালটেশন ফি" : "Consultation Fee"}
                  </span>
                  <strong className="mt-0.5 block text-sm font-semibold text-foreground">
                    {fee > 0 ? formatMoney(fee) : isBn ? "বুকিংয়ে দেখুন" : "See booking"}
                  </strong>
                </div>
                <div className="rounded-xl border border-border bg-card/90 p-3.5 shadow-xs">
                  <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {isBn ? "চেম্বার" : "Chamber"}
                  </span>
                  <strong className="mt-0.5 block truncate text-sm font-semibold text-foreground">
                    {chamber}
                  </strong>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold !text-white shadow-sm transition hover:bg-emerald-800"
                  href={`/appointment?doctor=${encodeURIComponent(doctorSlug)}`}
                >
                  <Icon name="calendar" size={17} />
                  {isBn ? "অ্যাপয়েন্টমেন্ট বুক করুন" : "Book Consultation"}
                </Link>
                {whatsappHref ? (
                  <a
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                    href={whatsappHref}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <Icon name="message" size={17} />
                    {isBn ? "WhatsApp যোগাযোগ" : "WhatsApp Inquiry"}
                  </a>
                ) : null}
                {doctor ? (
                  <Link
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition hover:bg-muted"
                    href={`/doctors/${encodeURIComponent(doctor.slug)}`}
                  >
                    {isBn ? "ডাক্তার প্রোফাইল" : "View Clinical Profile"}
                    <Icon name="arrow-right" size={15} />
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clinical Philosophy & Pillars */}
      <section className="py-14 sm:py-20">
        <div className="mx-auto w-full max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              {isBn ? "চিকিৎসা দর্শন" : "Clinical philosophy"}
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {isBn
                ? "সুস্থতা শুধু ওষুধ নয়—সঠিক জীবনধারার ধারাবাহিক অভ্যাস"
                : "Evidence-based medicine paired with sustainable daily habits"}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {isBn
                ? "প্রতিটি রোগীর শরীরের অবস্থা, খাদ্যাভ্যাস ও দৈনন্দিন রুটিন বুঝে প্রথাগত চিকিৎসার পাশাপাশি জীবনধারা পরিবর্তনের বাস্তবসম্মত পরিকল্পনা তৈরি করা হয়।"
                : "Every consultation pairs conventional medical judgment with personalized nutrition, safe movement, habit coaching, and structured follow-up."}
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CARE_PILLARS.map((pillar) => (
              <article
                className="rounded-2xl border border-border bg-card p-5 shadow-xs transition hover:border-emerald-200 hover:shadow-sm dark:hover:border-emerald-800"
                key={pillar.titleEn}
              >
                <span className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Icon name={pillar.icon} size={20} />
                </span>
                <h3 className="text-base font-semibold text-foreground">
                  {isBn ? pillar.titleBn : pillar.titleEn}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {isBn ? pillar.descBn : pillar.descEn}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Chamber Schedule */}
      <section className="border-t border-border/60 bg-secondary/35 py-14 sm:py-20">
        <div className="mx-auto grid w-full max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:px-8">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  {isBn ? "চেম্বার ও কনসালটেশন সময়সূচি" : "Weekly consultation schedule"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {isBn ? "সরাসরি ও অনলাইন সিরিয়ালের সক্রিয় সময়" : "Active chamber and online consultation hours"}
                </p>
              </div>
              <Link
                className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                href={`/appointment?doctor=${encodeURIComponent(doctorSlug)}`}
              >
                {isBn ? "সিরিয়াল নিন →" : "Reserve slot →"}
              </Link>
            </div>

            {doctor && doctor.schedules.length > 0 ? (
              <div className="divide-y divide-border">
                {doctor.schedules.map((slot) => {
                  const dayLabel = isBn ? WEEKDAYS_BN[slot.weekday] : WEEKDAYS_EN[slot.weekday];
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" key={slot.id}>
                      <div className="font-medium text-foreground">{dayLabel}</div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-muted-foreground">
                          {formatDisplayTime(slot.startTime)} – {formatDisplayTime(slot.endTime)}
                        </span>
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                          {slot.consultationMode === "ONLINE"
                            ? isBn ? "অনলাইন" : "Online"
                            : slot.consultationMode === "OFFLINE"
                              ? isBn ? "চেম্বার" : "Chamber"
                              : isBn ? "উভয়" : "Both"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-border bg-muted/30 p-5 text-sm text-muted-foreground">
                {isBn
                  ? `সর্বশেষ সময়সূচি জানতে অ্যাপয়েন্টমেন্ট পেজ দেখুন অথবা ${branding.hours}-এর মধ্যে যোগাযোগ করুন।`
                  : `Visit the appointment page for live availability or reach us during ${branding.hours}.`}
              </p>
            )}
          </div>

          <div className="flex flex-col justify-between gap-5 rounded-2xl border border-emerald-200/80 bg-emerald-950 p-6 text-white shadow-sm">
            <div className="space-y-3">
              <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-emerald-100">
                {isBn ? "আপনার পরবর্তী ধাপ" : "Continue exploring"}
              </span>
              <h2 className="text-xl font-bold leading-snug">
                {isBn
                  ? "ডাক্তার-নির্দেশিত ওয়েলনেস প্রোগ্রামে যুক্ত হয়ে শুরু করুন আপনার সুস্থতার যাত্রা"
                  : "Start a guided wellness program designed for lasting change"}
              </h2>
              <p className="text-sm text-emerald-100/90">
                {isBn
                  ? "ওজন নিয়ন্ত্রণ, ডায়াবেটিস ও উচ্চ রক্তচাপ ব্যবস্থাপনা এবং সার্বিক ফিটনেস প্রোগ্রাম দেখুন।"
                  : "Explore structured programs for Holistic Health, Weight Management, Diabetes, Hypertension, and Fitness."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold !text-emerald-950 transition hover:bg-emerald-50"
                href="/programs"
              >
                {isBn ? "প্রোগ্রামসমূহ দেখুন" : "Explore Programs"}
                <Icon name="arrow-right" size={15} />
              </Link>
              <Link
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/20"
                href="/about"
              >
                {isBn ? "Holy Life সম্পর্কে" : "About Holy Life"}
              </Link>
              <Link
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/20"
                href="/doctors"
              >
                {isBn ? "সব চিকিৎসক" : "All Doctors"}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
