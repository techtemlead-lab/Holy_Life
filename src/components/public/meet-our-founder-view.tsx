import Link from "next/link";
import { AboutFeatureIcon } from "@/components/public/about-section-switcher";
import { Icon } from "@/components/ui/icon";
import { formatDisplayTime } from "@/lib/appointments/time";
import { formatMoney } from "@/lib/commerce/money";
import {
  pickLocalized,
  type MeetOurFounderConfig,
  type SiteContentConfig,
} from "@/lib/cms/site-content";
import type { WebsiteBranding } from "@/lib/cms/types";
import type { Locale } from "@/lib/i18n/config";
import { isPlaceholderOrAgencyPhone } from "@/lib/launch/status";
import { buildWhatsAppClickToChatUrl, normalizeWhatsAppPhone } from "@/lib/messaging/whatsapp";

const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_BN = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];

export type FounderDoctorData = {
  slug: string;
  name: string;
  nameBn: string | null;
  qualifications: string | null;
  qualificationsBn: string | null;
  specialization: string | null;
  specializationBn: string | null;
  bio: string | null;
  bioBn: string | null;
  location: string | null;
  locationBn: string | null;
  imageUrl: string | null;
  phone: string | null;
  experienceYears: number | null;
  consultationFee: number;
  departmentName?: string | null;
  departmentNameBn?: string | null;
  schedules: Array<{
    id: string;
    weekday: number;
    startTime: string;
    endTime: string;
    consultationMode: string;
  }>;
} | null;

export function MeetOurFounderView({
  founder,
  legacyPageHeaders,
  branding,
  doctor,
  locale,
}: {
  founder: MeetOurFounderConfig;
  legacyPageHeaders: SiteContentConfig["pageHeaders"];
  branding: WebsiteBranding;
  doctor: FounderDoctorData;
  locale: Locale;
}) {
  const isBn = locale === "bn";
  const headingFontClass = isBn
    ? "font-bold leading-[1.26] tracking-tight"
    : "font-[family-name:var(--font-editorial),Georgia,serif] font-medium leading-[1.09] tracking-[-0.025em]";

  // Legacy overrides from pageHeaders act as fallback only when Meet Our Founder fields are blank
  const name =
    pickLocalized(locale, founder.name) ||
    pickLocalized(locale, legacyPageHeaders.founderTitle) ||
    (isBn ? doctor?.nameBn || "ডা. কাওসার আহমেদ" : doctor?.name || "Dr. Kawsar Ahmed");
  const roleLabel =
    pickLocalized(locale, founder.role) ||
    pickLocalized(locale, legacyPageHeaders.founderRole, isBn ? "প্রতিষ্ঠাতা ও সিইও" : "Founder & CEO");
  const badgeText = pickLocalized(locale, founder.badge);
  const qualifications =
    pickLocalized(locale, founder.qualifications) ||
    (isBn
      ? doctor?.qualificationsBn || doctor?.qualifications || ""
      : doctor?.qualifications || "");
  const specialization =
    pickLocalized(locale, founder.specialization) ||
    (isBn
      ? doctor?.specializationBn || doctor?.specialization || ""
      : doctor?.specialization || "");
  const bio =
    pickLocalized(locale, founder.bio) ||
    pickLocalized(locale, legacyPageHeaders.founderBio) ||
    (isBn ? doctor?.bioBn || doctor?.bio || "" : doctor?.bio || "");
  const founderImageSrc =
    founder.portraitImage.trim() ||
    legacyPageHeaders.founderImage.trim() ||
    doctor?.imageUrl ||
    "";
  const initials = founder.portraitInitials.trim() || "KA";

  const experienceDisplay =
    pickLocalized(locale, founder.experienceValue) ||
    (doctor?.experienceYears
      ? isBn
        ? `${doctor.experienceYears}+ বছর`
        : `${doctor.experienceYears}+ years`
      : isBn
        ? "অভিজ্ঞ চিকিৎসক"
        : "Lead Physician");
  const feeDisplay =
    pickLocalized(locale, founder.feeValueOverride) ||
    (doctor && doctor.consultationFee > 0
      ? formatMoney(doctor.consultationFee)
      : isBn
        ? "বুকিংয়ে দেখুন"
        : "See booking");
  const chamberDisplay =
    pickLocalized(locale, founder.chamberValue) ||
    (isBn
      ? doctor?.locationBn || doctor?.location || branding.address
      : doctor?.location || branding.address);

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

  const messageParagraphs = pickLocalized(locale, founder.messageBody)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="bg-background text-foreground">
      {/* 1. Clean Clinical Founder Hero Band */}
      <section className="border-b border-slate-200/75 bg-gradient-to-b from-[#F3F8F6] via-[#FAFBF9] to-background dark:border-border/70 dark:from-[#071411] dark:via-[#0a1814] dark:to-background">
        <div className="mx-auto w-full max-w-7xl px-4 pb-14 pt-8 sm:px-6 sm:pb-16 sm:pt-12 lg:px-8 lg:pb-20 lg:pt-14">
          <nav
            aria-label="Breadcrumb"
            className="mb-8 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground"
          >
            <Link className="transition hover:text-[#0C2E28] dark:hover:text-teal-300" href="/">
              {isBn ? "হোম" : "Home"}
            </Link>
            <span className="opacity-45">/</span>
            <Link
              className="transition hover:text-[#0C2E28] dark:hover:text-teal-300"
              href="/about"
            >
              {isBn ? "আমাদের সম্পর্কে" : "About"}
            </Link>
            <span className="opacity-45">/</span>
            <span className="text-foreground">{name}</span>
          </nav>

          <div className="grid items-center gap-10 lg:grid-cols-[296px_minmax(0,1fr)] lg:gap-14">
            {/* Clean Unobstructed Portrait */}
            <div className="mx-auto w-full max-w-[280px] lg:mx-0 lg:max-w-none">
              <div className="aspect-[4/5] overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-b from-[#0C2E28] to-[#124B40] shadow-xl dark:border-border/80">
                {founderImageSrc ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    alt={name}
                    className="h-full w-full object-cover object-top"
                    src={founderImageSrc}
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-white">
                    <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-full border border-white/30 bg-white/10 font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium">
                      {initials}
                    </div>
                    <strong className="text-lg font-semibold">{name}</strong>
                    <span className="mt-1 text-xs text-teal-100/85">{roleLabel}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Founder Details */}
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                {badgeText ? (
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                    {badgeText}
                  </p>
                ) : null}
                {doctor?.departmentName ? (
                  <span className="inline-flex items-center rounded-full border border-slate-200/80 bg-white px-3 py-1 text-[11px] font-medium text-slate-600 dark:border-border dark:bg-card dark:text-slate-300">
                    {isBn ? doctor.departmentNameBn || doctor.departmentName : doctor.departmentName}
                  </span>
                ) : null}
              </div>

              <div className="space-y-2">
                <h1
                  className={`text-[#10201C] dark:text-white ${headingFontClass} ${
                    isBn
                      ? "text-[clamp(2rem,3.5vw,2.95rem)]"
                      : "text-[clamp(2.35rem,4.2vw,3.5rem)]"
                  }`}
                >
                  {name}
                </h1>
                {qualifications ? (
                  <p className="text-base font-semibold text-[#0C2E28] dark:text-teal-300">
                    {qualifications}
                  </p>
                ) : null}
                {specialization ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">{specialization}</p>
                ) : null}
              </div>

              {bio ? (
                <p
                  className={`max-w-2xl text-[15.5px] text-slate-600 sm:text-[16.5px] dark:text-slate-300 ${
                    isBn ? "leading-[1.86]" : "leading-[1.75]"
                  }`}
                >
                  {bio}
                </p>
              ) : null}

              {/* Clean Quick Info Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-border dark:bg-card">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                    {pickLocalized(locale, founder.experienceLabel)}
                  </span>
                  <strong className="mt-1 block text-sm font-semibold text-[#10201C] dark:text-white">
                    {experienceDisplay}
                  </strong>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-border dark:bg-card">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                    {pickLocalized(locale, founder.feeLabel)}
                  </span>
                  <strong className="mt-1 block text-sm font-semibold text-[#10201C] dark:text-white">
                    {feeDisplay}
                  </strong>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-border dark:bg-card">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                    {pickLocalized(locale, founder.chamberLabel)}
                  </span>
                  <strong className="mt-1 block truncate text-sm font-semibold text-[#10201C] dark:text-white">
                    {chamberDisplay}
                  </strong>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#0C2E28] px-6 text-sm font-semibold !text-white shadow-sm transition hover:bg-[#13423A] dark:bg-teal-600 dark:hover:bg-teal-500"
                  href={founder.primaryCtaHref}
                >
                  <Icon name="calendar" size={17} />
                  <span>{pickLocalized(locale, founder.primaryCtaLabel)}</span>
                </Link>
                {whatsappHref ? (
                  <a
                    className="inline-flex h-12 items-center gap-2 rounded-xl border border-emerald-300/80 bg-emerald-50 px-5 text-sm font-semibold text-[#0C2E28] transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-950"
                    href={whatsappHref}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <Icon name="message" size={17} />
                    <span>{pickLocalized(locale, founder.whatsappCtaLabel)}</span>
                  </a>
                ) : null}
                {doctor ? (
                  <Link
                    className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-300/90 bg-white px-5 text-sm font-semibold text-[#10201C] transition hover:bg-[#F4F7F5] dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted"
                    href={`/doctors/${encodeURIComponent(doctor.slug)}`}
                  >
                    <span>{pickLocalized(locale, founder.profileCtaLabel)}</span>
                    <Icon name="arrow-right" size={15} />
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Clean Founder's Message */}
      {founder.showFounderMessage && messageParagraphs.length > 0 ? (
        <section className="py-16 sm:py-24">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="space-y-3 lg:col-span-5">
                {pickLocalized(locale, founder.messageEyebrow) ? (
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                    {pickLocalized(locale, founder.messageEyebrow)}
                  </p>
                ) : null}
                <h2
                  className={`text-2xl text-[#10201C] sm:text-[2.15rem] dark:text-white ${headingFontClass}`}
                >
                  {pickLocalized(locale, founder.messageTitle)}
                </h2>
              </div>

              <div className="rounded-3xl border border-slate-200/80 bg-white p-8 shadow-xs sm:p-10 lg:col-span-7 dark:border-border dark:bg-card">
                <div
                  className={`space-y-4 border-l-2 border-[#0D9488] pl-6 text-[16px] text-slate-600 sm:text-[17px] dark:text-slate-200 ${
                    isBn ? "leading-[1.88]" : "leading-[1.78]"
                  }`}
                >
                  {messageParagraphs.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>
                <div className="mt-7 border-t border-slate-100 pt-5 pl-6 dark:border-border">
                  <strong className="block text-sm font-bold text-[#10201C] dark:text-white">
                    {name}
                  </strong>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    {roleLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* 3. Clinical Philosophy & Care Pillars */}
      {founder.pillars.length > 0 ? (
        <section className="border-y border-slate-200/70 bg-[#F4F7F5] py-16 sm:py-24 dark:border-border/70 dark:bg-[#0b1613]">
          <div className="mx-auto w-full max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-end gap-5 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                {pickLocalized(locale, founder.philosophyEyebrow) ? (
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                    {pickLocalized(locale, founder.philosophyEyebrow)}
                  </p>
                ) : null}
                <h2
                  className={`text-2xl text-[#10201C] sm:text-[2.2rem] dark:text-white ${headingFontClass}`}
                >
                  {pickLocalized(locale, founder.philosophyTitle)}
                </h2>
              </div>
              {pickLocalized(locale, founder.philosophyDescription) ? (
                <p className="text-[15px] leading-relaxed text-slate-600 lg:col-span-5 dark:text-slate-300">
                  {pickLocalized(locale, founder.philosophyDescription)}
                </p>
              ) : null}
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {founder.pillars.map((pillar, idx) => (
                <article
                  className="flex h-full flex-col gap-5 rounded-2xl border border-slate-200/80 bg-white p-7 shadow-2xs transition duration-200 hover:border-emerald-300/80 hover:shadow-md dark:border-border dark:bg-card dark:hover:border-teal-700"
                  key={`${pillar.title.en}-${idx}`}
                >
                  <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#0C2E28] dark:bg-emerald-950/70 dark:text-teal-300">
                    <AboutFeatureIcon className="size-5" name={pillar.icon} />
                  </span>
                  <div className="space-y-2">
                    <h3 className="text-base font-bold tracking-tight text-[#10201C] dark:text-white">
                      {pickLocalized(locale, pillar.title)}
                    </h3>
                    <p
                      className={`text-sm text-slate-600 dark:text-slate-300 ${
                        isBn ? "leading-[1.8]" : "leading-relaxed"
                      }`}
                    >
                      {pickLocalized(locale, pillar.description)}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 4. Chamber Schedule & Closing Card */}
      <section className="py-16 sm:py-24">
        <div
          className={
            founder.showScheduleSection
              ? "mx-auto grid w-full max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:px-8"
              : "mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8"
          }
        >
          {founder.showScheduleSection ? (
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8 dark:border-border dark:bg-card">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-border">
                <div>
                  <h2
                    className={`text-xl text-[#10201C] sm:text-2xl dark:text-white ${headingFontClass}`}
                  >
                    {pickLocalized(locale, founder.scheduleTitle)}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {pickLocalized(locale, founder.scheduleSubtitle)}
                  </p>
                </div>
                <Link
                  className="text-xs font-semibold text-[#0D9488] hover:underline dark:text-teal-400"
                  href={founder.primaryCtaHref}
                >
                  {pickLocalized(locale, founder.scheduleLinkLabel)}
                </Link>
              </div>

              {doctor && doctor.schedules.length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-border">
                  {doctor.schedules.map((slot) => {
                    const dayLabel = isBn ? WEEKDAYS_BN[slot.weekday] : WEEKDAYS_EN[slot.weekday];
                    return (
                      <div
                        className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-sm"
                        key={slot.id}
                      >
                        <div className="font-semibold text-[#10201C] dark:text-white">
                          {dayLabel}
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                            {formatDisplayTime(slot.startTime)} – {formatDisplayTime(slot.endTime)}
                          </span>
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-[#0C2E28] dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                            {slot.consultationMode === "ONLINE"
                              ? isBn
                                ? "অনলাইন"
                                : "Online"
                              : slot.consultationMode === "OFFLINE"
                                ? isBn
                                  ? "চেম্বার"
                                  : "Chamber"
                                : isBn
                                  ? "উভয়"
                                  : "Both"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-slate-200 bg-[#FAFBF9] p-6 text-sm text-slate-600 dark:border-border dark:bg-muted/30 dark:text-slate-400">
                  {isBn
                    ? `সর্বশেষ সময়সূচি জানতে অ্যাপয়েন্টমেন্ট পেজ দেখুন অথবা ${branding.hours}-এর মধ্যে যোগাযোগ করুন।`
                    : `Visit the appointment page for live availability or reach us during ${branding.hours}.`}
                </p>
              )}
            </div>
          ) : null}

          <div className="flex flex-col justify-between gap-6 rounded-3xl bg-gradient-to-br from-[#0C2E28] to-[#11483E] p-7 text-white shadow-xl sm:p-8">
            <div className="space-y-3">
              {pickLocalized(locale, founder.closingBadge) ? (
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-200">
                  {pickLocalized(locale, founder.closingBadge)}
                </p>
              ) : null}
              <h2 className={`text-xl text-white sm:text-2xl ${headingFontClass}`}>
                {pickLocalized(locale, founder.closingTitle)}
              </h2>
              <p className="text-sm leading-relaxed text-teal-50/85">
                {pickLocalized(locale, founder.closingDescription)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {pickLocalized(locale, founder.closingPrimaryLabel) ? (
                <Link
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold !text-[#0C2E28] transition hover:bg-emerald-50"
                  href={founder.closingPrimaryHref}
                >
                  <span>{pickLocalized(locale, founder.closingPrimaryLabel)}</span>
                  <Icon name="arrow-right" size={15} />
                </Link>
              ) : null}
              {pickLocalized(locale, founder.closingSecondaryLabel) ? (
                <Link
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/20"
                  href={founder.closingSecondaryHref}
                >
                  {pickLocalized(locale, founder.closingSecondaryLabel)}
                </Link>
              ) : null}
              {pickLocalized(locale, founder.closingTertiaryLabel) ? (
                <Link
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/20"
                  href={founder.closingTertiaryHref}
                >
                  {pickLocalized(locale, founder.closingTertiaryLabel)}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
