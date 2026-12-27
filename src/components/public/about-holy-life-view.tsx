import Image from "next/image";
import Link from "next/link";
import { Compass, Leaf, ShieldCheck, Sparkles } from "lucide-react";
import { AboutFeatureIcon } from "@/components/public/about-section-switcher";
import { Icon } from "@/components/ui/icon";
import {
  pickLocalized,
  type AboutHolyLifeConfig,
  type AboutStoryBlockItem,
  type MeetOurFounderConfig,
} from "@/lib/cms/site-content";
import type { Locale } from "@/lib/i18n/config";

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function renderStoryBlockProse(block: AboutStoryBlockItem, locale: Locale, className: string) {
  const paragraphs = splitParagraphs(pickLocalized(locale, block.body));
  return (
    <div className={className}>
      {paragraphs.map((paragraph, pIdx) => (
        <p key={`${block.id}-${pIdx}`}>{paragraph}</p>
      ))}
    </div>
  );
}

export function AboutHolyLifeView({
  about,
  founder,
  locale,
  founderDoctorImage,
}: {
  about: AboutHolyLifeConfig;
  founder: MeetOurFounderConfig;
  locale: Locale;
  founderDoctorImage?: string | null;
  founderHref?: string;
}) {
  const isBn = locale === "bn";
  const heroEyebrow = pickLocalized(locale, about.heroEyebrow);
  const heroTitle = pickLocalized(locale, about.heroTitle);
  const heroDescription = pickLocalized(locale, about.heroDescription);
  const heroTrustNote = pickLocalized(locale, about.heroTrustNote);
  const primaryCtaLabel = pickLocalized(locale, about.primaryCtaLabel);
  const secondaryCtaLabel = pickLocalized(locale, about.secondaryCtaLabel);
  const heroImage = about.heroImage.trim() || "/home/trust-care.jpg";
  const heroImageAlt = pickLocalized(locale, about.heroImageAlt, heroTitle);
  const storyImage = about.storyImage.trim();
  const storyImageCaption = pickLocalized(locale, about.storyImageCaption);

  const spotlightName =
    pickLocalized(locale, about.founderSpotlightName) ||
    pickLocalized(locale, founder.name, isBn ? "ডা. কাওসার আহমেদ" : "Dr. Kawsar Ahmed");
  const spotlightBio =
    pickLocalized(locale, about.founderSpotlightBio) || pickLocalized(locale, founder.bio);
  const spotlightBadge = pickLocalized(locale, about.founderSpotlightBadge);
  const spotlightImage =
    about.founderSpotlightImage.trim() ||
    founder.portraitImage.trim() ||
    founderDoctorImage?.trim() ||
    "";
  const spotlightInitials = founder.portraitInitials.trim() || "KA";
  const spotlightPrimaryLabel = pickLocalized(locale, about.founderSpotlightPrimaryLabel);
  const spotlightSecondaryLabel = pickLocalized(locale, about.founderSpotlightSecondaryLabel);

  const valuesEyebrow = pickLocalized(locale, about.valuesEyebrow);
  const valuesTitle = pickLocalized(locale, about.valuesTitle);
  const valuesDescription = pickLocalized(locale, about.valuesDescription);

  const ctaEyebrow = pickLocalized(locale, about.ctaEyebrow);
  const ctaTitle = pickLocalized(locale, about.ctaTitle);
  const ctaDescription = pickLocalized(locale, about.ctaDescription);
  const ctaPrimaryLabel = pickLocalized(locale, about.ctaPrimaryLabel);
  const ctaSecondaryLabel = pickLocalized(locale, about.ctaSecondaryLabel);

  const headingFontClass = isBn
    ? "font-bold leading-[1.26] tracking-tight"
    : "font-[family-name:var(--font-editorial),Georgia,serif] font-medium leading-[1.09] tracking-[-0.025em]";

  const leadBlock = about.storyBlocks[0];
  const hasMissionVisionPair = about.storyBlocks.length >= 3;
  const missionBlock = hasMissionVisionPair ? about.storyBlocks[1] : undefined;
  const visionBlock = hasMissionVisionPair ? about.storyBlocks[2] : undefined;
  const remainingBlocks = hasMissionVisionPair
    ? about.storyBlocks.slice(3)
    : about.storyBlocks.slice(1);

  return (
    <div className="bg-background text-foreground">
      {/* 1. Clean Clinical Hero Band */}
      <section className="border-b border-slate-200/75 bg-gradient-to-b from-[#F3F8F6] via-[#FAFBF9] to-background dark:border-border/70 dark:from-[#071411] dark:via-[#0a1814] dark:to-background">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-12 lg:px-8 lg:pb-20 lg:pt-14">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="mb-8 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground"
          >
            <Link className="transition hover:text-[#0C2E28] dark:hover:text-teal-300" href="/">
              {isBn ? "হোম" : "Home"}
            </Link>
            <span className="opacity-45">/</span>
            <span className="text-foreground">
              {pickLocalized(locale, about.menuLabel, isBn ? "হলি লাইফ সম্পর্কে" : "About Holy Life")}
            </span>
          </nav>

          {/* 12-Col Hero Split */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="min-w-0 space-y-6 lg:col-span-6">
              {heroEyebrow ? (
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                  {heroEyebrow}
                </p>
              ) : null}

              <h1
                className={`text-[#10201C] dark:text-white ${headingFontClass} ${
                  isBn
                    ? "text-[clamp(1.95rem,3.3vw,2.85rem)]"
                    : "text-[clamp(2.3rem,4vw,3.45rem)]"
                }`}
              >
                {heroTitle}
              </h1>

              {heroDescription ? (
                <p
                  className={`max-w-xl text-[15.5px] text-slate-600 sm:text-[17px] dark:text-slate-300 ${
                    isBn ? "leading-[1.86]" : "leading-[1.74]"
                  }`}
                >
                  {heroDescription}
                </p>
              ) : null}

              {primaryCtaLabel || secondaryCtaLabel ? (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {primaryCtaLabel ? (
                    <Link
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#0C2E28] px-6 text-sm font-semibold !text-white shadow-sm transition hover:bg-[#13423A] dark:bg-teal-600 dark:hover:bg-teal-500"
                      href={about.primaryCtaHref}
                    >
                      <span>{primaryCtaLabel}</span>
                      <Icon name="arrow-right" size={17} />
                    </Link>
                  ) : null}
                  {secondaryCtaLabel ? (
                    <Link
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-300/90 bg-white px-6 text-sm font-semibold text-[#0C2E28] transition hover:border-emerald-400/70 hover:bg-[#F7FAF9] dark:border-border dark:bg-card dark:text-emerald-200 dark:hover:bg-emerald-950/60"
                      href={about.secondaryCtaHref}
                    >
                      {secondaryCtaLabel}
                    </Link>
                  ) : null}
                </div>
              ) : null}

              {heroTrustNote ? (
                <div className="flex items-center gap-2 pt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-[#0D9488]" />
                  <span>{heroTrustNote}</span>
                </div>
              ) : null}
            </div>

            {/* Clean Unobstructed Hero Photo */}
            <div className="lg:col-span-6">
              <figure className="mx-auto max-w-xl lg:max-w-none">
                <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-100 shadow-xl dark:border-border/80 dark:bg-slate-900">
                  <Image
                    alt={heroImageAlt}
                    className="aspect-[16/11] h-full w-full object-cover"
                    decoding="async"
                    fetchPriority="high"
                    height={660}
                    src={heroImage}
                    unoptimized
                    width={960}
                  />
                </div>
                {heroImageAlt ? (
                  <figcaption className="mt-3 text-center text-xs font-medium text-slate-500 lg:text-right dark:text-slate-400">
                    {heroImageAlt}
                  </figcaption>
                ) : null}
              </figure>
            </div>
          </div>

          {/* Clean Hairline Metrics Strip */}
          {about.highlights.length > 0 ? (
            <div className="mt-14 border-y border-slate-200/80 py-7 sm:mt-16 dark:border-border/80">
              <div
                className={`grid gap-y-6 divide-slate-200/80 dark:divide-border/80 ${
                  about.highlights.length === 1
                    ? "grid-cols-1"
                    : about.highlights.length === 2
                      ? "grid-cols-1 sm:grid-cols-2 sm:divide-x"
                      : about.highlights.length === 3
                        ? "grid-cols-1 sm:grid-cols-3 sm:divide-x"
                        : "grid-cols-2 sm:divide-x lg:grid-cols-4"
                }`}
              >
                {about.highlights.map((stat, idx) => (
                  <div className="px-4 first:pl-0 sm:px-6 lg:px-8" key={`${stat.value}-${idx}`}>
                    <strong
                      className={`block text-3xl text-[#0C2E28] sm:text-[2.35rem] dark:text-white ${
                        isBn
                          ? "font-bold tracking-tight"
                          : "font-[family-name:var(--font-editorial),Georgia,serif] font-medium tracking-[-0.02em]"
                      }`}
                    >
                      {stat.value || "—"}
                    </strong>
                    <span className="mt-1 block text-xs font-medium text-slate-600 sm:text-sm dark:text-slate-400">
                      {pickLocalized(locale, stat.label)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* 2. Lead Narrative Block (Our Story / Challenge) */}
      {leadBlock ? (
        <section className="py-16 sm:py-24">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-16">
              {storyImage ? (
                <figure className="order-2 lg:order-1 lg:col-span-6">
                  <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-100 shadow-lg dark:border-border dark:bg-slate-900">
                    <Image
                      alt={storyImageCaption || pickLocalized(locale, leadBlock.title)}
                      className="aspect-[4/3] h-full w-full object-cover"
                      height={600}
                      src={storyImage}
                      unoptimized
                      width={800}
                    />
                  </div>
                  {storyImageCaption ? (
                    <figcaption className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {storyImageCaption}
                    </figcaption>
                  ) : null}
                </figure>
              ) : null}

              <div
                className={
                  storyImage
                    ? "order-1 space-y-5 lg:order-2 lg:col-span-6"
                    : "mx-auto max-w-3xl space-y-5 text-center lg:col-span-12"
                }
              >
                {pickLocalized(locale, leadBlock.eyebrow) ? (
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                    {pickLocalized(locale, leadBlock.eyebrow)}
                  </p>
                ) : null}
                <h2
                  className={`text-2xl text-[#10201C] sm:text-[2.25rem] dark:text-white ${headingFontClass}`}
                >
                  {pickLocalized(locale, leadBlock.title)}
                </h2>
                {renderStoryBlockProse(
                  leadBlock,
                  locale,
                  `space-y-4 text-[15.5px] text-slate-600 sm:text-[16.5px] dark:text-slate-300 ${
                    isBn ? "leading-[1.88]" : "leading-[1.78]"
                  }`,
                )}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* 3. Mission & Vision Balanced Contrast Pair */}
      {missionBlock && visionBlock ? (
        <section className="border-y border-slate-200/70 bg-[#F4F7F5] py-16 sm:py-24 dark:border-border/70 dark:bg-[#0b1613]">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-6 px-4 sm:gap-8 sm:px-6 lg:grid-cols-2 lg:px-8">
            {/* Mission */}
            <article className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-8 shadow-xs sm:p-11 dark:border-border dark:bg-card">
              <div className="space-y-5">
                <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#0C2E28] dark:bg-emerald-950/70 dark:text-teal-300">
                  <Compass aria-hidden="true" className="size-6" />
                </span>
                {pickLocalized(locale, missionBlock.eyebrow) ? (
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                    {pickLocalized(locale, missionBlock.eyebrow)}
                  </p>
                ) : null}
                <h2
                  className={`text-2xl text-[#10201C] sm:text-[2rem] dark:text-white ${headingFontClass}`}
                >
                  {pickLocalized(locale, missionBlock.title)}
                </h2>
              </div>
              {renderStoryBlockProse(
                missionBlock,
                locale,
                `mt-6 space-y-4 border-t border-slate-100 pt-6 text-[15.5px] text-slate-600 dark:border-border dark:text-slate-300 ${
                  isBn ? "leading-[1.86]" : "leading-[1.76]"
                }`,
              )}
            </article>

            {/* Vision */}
            <article className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#0C2E28] to-[#0F453B] p-8 text-white shadow-lg sm:p-11">
              <div className="space-y-5">
                <span className="inline-flex size-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-teal-200">
                  <Sparkles aria-hidden="true" className="size-6" />
                </span>
                {pickLocalized(locale, visionBlock.eyebrow) ? (
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-200">
                    {pickLocalized(locale, visionBlock.eyebrow)}
                  </p>
                ) : null}
                <h2 className={`text-2xl text-white sm:text-[2rem] ${headingFontClass}`}>
                  {pickLocalized(locale, visionBlock.title)}
                </h2>
              </div>
              {renderStoryBlockProse(
                visionBlock,
                locale,
                `mt-6 space-y-4 border-t border-white/15 pt-6 text-[15.5px] text-teal-50/90 ${
                  isBn ? "leading-[1.86]" : "leading-[1.76]"
                }`,
              )}
            </article>
          </div>
        </section>
      ) : null}

      {/* 4. Core Values / Why Holy Life */}
      {about.values.length > 0 ? (
        <section className="py-16 sm:py-24">
          <div className="mx-auto w-full max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-end gap-5 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                {valuesEyebrow ? (
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                    {valuesEyebrow}
                  </p>
                ) : null}
                <h2
                  className={`text-2xl text-[#10201C] sm:text-[2.2rem] dark:text-white ${headingFontClass}`}
                >
                  {valuesTitle}
                </h2>
              </div>
              {valuesDescription ? (
                <p className="text-[15px] leading-relaxed text-slate-600 lg:col-span-5 dark:text-slate-300">
                  {valuesDescription}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {about.values.map((card, idx) => (
                <article
                  className="flex h-full flex-col gap-5 rounded-2xl border border-slate-200/80 bg-[#FAFBF9] p-7 transition duration-200 hover:border-emerald-300/80 hover:bg-white hover:shadow-md dark:border-border dark:bg-card dark:hover:border-teal-700"
                  key={`${card.title.en}-${idx}`}
                >
                  <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#0C2E28] dark:bg-emerald-950/70 dark:text-teal-300">
                    <AboutFeatureIcon className="size-5" name={card.icon} />
                  </span>
                  <div className="space-y-2">
                    <h3 className="text-base font-bold tracking-tight text-[#10201C] dark:text-white">
                      {pickLocalized(locale, card.title)}
                    </h3>
                    <p
                      className={`text-sm text-slate-600 dark:text-slate-300 ${
                        isBn ? "leading-[1.8]" : "leading-relaxed"
                      }`}
                    >
                      {pickLocalized(locale, card.description)}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 5. Serene Centered Editorial Manifesto (Our Belief / Extra Story Blocks) */}
      {remainingBlocks.length > 0 ? (
        <section className="border-y border-slate-200/70 bg-[#F3F8F6] py-16 sm:py-24 dark:border-border/70 dark:bg-[#0c1916]">
          <div className="mx-auto w-full max-w-4xl space-y-12 px-4 sm:px-6 lg:px-8">
            {remainingBlocks.map((block, idx) => {
              const displayIndex = hasMissionVisionPair ? idx + 4 : idx + 2;
              const paragraphs = splitParagraphs(pickLocalized(locale, block.body));
              const lastPara = paragraphs[paragraphs.length - 1];
              const hasSignatureLine = Boolean(
                paragraphs.length > 1 && lastPara && lastPara.length <= 48,
              );
              const bodyParas = hasSignatureLine ? paragraphs.slice(0, -1) : paragraphs;

              return (
                <article className="space-y-6 text-center" key={block.id || displayIndex}>
                  <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-white text-[#0C2E28] shadow-xs dark:bg-emerald-950/70 dark:text-teal-300">
                    <Leaf aria-hidden="true" className="size-5" />
                  </span>
                  {pickLocalized(locale, block.eyebrow) ? (
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                      {pickLocalized(locale, block.eyebrow)}
                    </p>
                  ) : null}
                  <h2
                    className={`mx-auto max-w-2xl text-2xl text-[#10201C] sm:text-[2.25rem] dark:text-white ${headingFontClass}`}
                  >
                    {pickLocalized(locale, block.title)}
                  </h2>
                  <div
                    className={`mx-auto max-w-2xl space-y-4 text-[16px] text-slate-600 sm:text-[17px] dark:text-slate-300 ${
                      isBn ? "leading-[1.88]" : "leading-[1.8]"
                    }`}
                  >
                    {bodyParas.map((paragraph, pIdx) => (
                      <p key={`${block.id}-${pIdx}`}>{paragraph}</p>
                    ))}
                  </div>
                  {hasSignatureLine && lastPara ? (
                    <p
                      className={`pt-2 text-xl text-[#0C2E28] dark:text-teal-300 ${
                        isBn
                          ? "font-bold"
                          : "font-[family-name:var(--font-editorial),Georgia,serif] italic"
                      }`}
                    >
                      {lastPara}
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 6. Clean Founder Spotlight */}
      {about.showFounderSpotlight ? (
        <section className="py-16 sm:py-20">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-10 dark:border-border dark:bg-card">
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[188px_minmax(0,1fr)] lg:gap-12">
                <div className="h-32 w-28 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0C2E28] to-teal-800 shadow-md lg:aspect-[4/5] lg:h-auto lg:w-full">
                  {spotlightImage ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      alt={spotlightName}
                      className="h-full w-full object-cover object-top"
                      src={spotlightImage}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-4 text-center text-white">
                      <span className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium">
                        {spotlightInitials}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {spotlightBadge ? (
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                      {spotlightBadge}
                    </p>
                  ) : null}
                  <h2
                    className={`text-2xl text-[#10201C] sm:text-[2.15rem] dark:text-white ${headingFontClass}`}
                  >
                    {spotlightName}
                  </h2>
                  {spotlightBio ? (
                    <p
                      className={`max-w-3xl text-[15.5px] text-slate-600 dark:text-slate-300 ${
                        isBn ? "leading-[1.84]" : "leading-[1.74]"
                      }`}
                    >
                      {spotlightBio}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    {spotlightPrimaryLabel ? (
                      <Link
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0C2E28] px-5 text-sm font-semibold !text-white shadow-xs transition hover:bg-[#13423A] dark:bg-teal-600 dark:hover:bg-teal-500"
                        href={about.founderSpotlightPrimaryHref}
                      >
                        <span>{spotlightPrimaryLabel}</span>
                        <Icon name="arrow-right" size={15} />
                      </Link>
                    ) : null}
                    {spotlightSecondaryLabel ? (
                      <Link
                        className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300/90 bg-white px-5 text-sm font-semibold text-[#10201C] transition hover:bg-[#F4F7F5] dark:border-border dark:bg-background dark:text-foreground dark:hover:bg-muted"
                        href={about.founderSpotlightSecondaryHref}
                      >
                        <Icon name="calendar" size={15} />
                        <span>{spotlightSecondaryLabel}</span>
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* 7. Clean Closing CTA Banner */}
      {ctaTitle ? (
        <section className="pb-16 pt-2 sm:pb-24 sm:pt-4">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-gradient-to-br from-[#0C2E28] to-[#11483E] p-8 text-white shadow-xl sm:p-12 lg:p-14">
              <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
                <div className="max-w-2xl space-y-3">
                  {ctaEyebrow ? (
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-200">
                      {ctaEyebrow}
                    </p>
                  ) : null}
                  <h2 className={`text-2xl text-white sm:text-[2.25rem] ${headingFontClass}`}>
                    {ctaTitle}
                  </h2>
                  {ctaDescription ? (
                    <p
                      className={`text-[15px] text-teal-50/85 sm:text-base ${
                        isBn ? "leading-[1.82]" : "leading-relaxed"
                      }`}
                    >
                      {ctaDescription}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  {ctaPrimaryLabel ? (
                    <Link
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold !text-[#0C2E28] shadow-xs transition hover:bg-emerald-50"
                      href={about.ctaPrimaryHref}
                    >
                      <span>{ctaPrimaryLabel}</span>
                      <Icon name="arrow-right" size={16} />
                    </Link>
                  ) : null}
                  {ctaSecondaryLabel ? (
                    <Link
                      className="inline-flex h-12 items-center justify-center rounded-xl border border-white/30 bg-white/10 px-6 text-sm font-semibold text-white transition hover:bg-white/20"
                      href={about.ctaSecondaryHref}
                    >
                      {ctaSecondaryLabel}
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
