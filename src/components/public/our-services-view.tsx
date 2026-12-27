import Image from "next/image";
import Link from "next/link";
import { Check, ShieldCheck } from "lucide-react";
import { AboutFeatureIcon } from "@/components/public/about-section-switcher";
import { Icon } from "@/components/ui/icon";
import { pickLocalized, type OurServicesConfig } from "@/lib/cms/site-content";
import type { Locale } from "@/lib/i18n/config";

export function OurServicesView({
  services,
  locale,
}: {
  services: OurServicesConfig;
  locale: Locale;
}) {
  const isBn = locale === "bn";
  const headingFontClass = isBn
    ? "font-bold leading-[1.26] tracking-tight"
    : "font-[family-name:var(--font-editorial),Georgia,serif] font-medium leading-[1.09] tracking-[-0.025em]";

  const heroEyebrow = pickLocalized(locale, services.heroEyebrow);
  const heroTitle = pickLocalized(locale, services.heroTitle);
  const heroDescription = pickLocalized(locale, services.heroDescription);
  const heroTrustNote = pickLocalized(locale, services.heroTrustNote);
  const heroImage = services.heroImage.trim() || "/home-hero-clinic.jpg";
  const heroImageAlt = pickLocalized(locale, services.heroImageAlt, heroTitle);
  const primaryCtaLabel = pickLocalized(locale, services.primaryCtaLabel);
  const secondaryCtaLabel = pickLocalized(locale, services.secondaryCtaLabel);

  const servicesEyebrow = pickLocalized(locale, services.servicesEyebrow);
  const servicesTitle = pickLocalized(locale, services.servicesTitle);
  const servicesDescription = pickLocalized(locale, services.servicesDescription);

  const careEyebrow = pickLocalized(locale, services.careJourneyEyebrow);
  const careTitle = pickLocalized(locale, services.careJourneyTitle);
  const careDescription = pickLocalized(locale, services.careJourneyDescription);

  const whoEyebrow = pickLocalized(locale, services.whoWeServeEyebrow);
  const whoTitle = pickLocalized(locale, services.whoWeServeTitle);

  const ctaEyebrow = pickLocalized(locale, services.ctaEyebrow);
  const ctaTitle = pickLocalized(locale, services.ctaTitle);
  const ctaDescription = pickLocalized(locale, services.ctaDescription);
  const ctaPrimaryLabel = pickLocalized(locale, services.ctaPrimaryLabel);
  const ctaSecondaryLabel = pickLocalized(locale, services.ctaSecondaryLabel);

  return (
    <div className="bg-background text-foreground">
      {/* 1. Clean Clinical Hero Band */}
      <section className="border-b border-slate-200/75 bg-gradient-to-b from-[#F3F8F6] via-[#FAFBF9] to-background dark:border-border/70 dark:from-[#071411] dark:via-[#0a1814] dark:to-background">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-12 lg:px-8 lg:pb-20 lg:pt-14">
          <nav
            aria-label="Breadcrumb"
            className="mb-8 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground"
          >
            <Link className="transition hover:text-[#0C2E28] dark:hover:text-teal-300" href="/">
              {isBn ? "হোম" : "Home"}
            </Link>
            <span className="opacity-45">/</span>
            <span className="text-foreground">
              {pickLocalized(locale, services.menuLabel, isBn ? "আমাদের সেবাসমূহ" : "Our Services")}
            </span>
          </nav>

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
                      href={services.primaryCtaHref}
                    >
                      <span>{primaryCtaLabel}</span>
                      <Icon name="arrow-right" size={17} />
                    </Link>
                  ) : null}
                  {secondaryCtaLabel ? (
                    <Link
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-300/90 bg-white px-6 text-sm font-semibold text-[#0C2E28] transition hover:border-emerald-400/70 hover:bg-[#F7FAF9] dark:border-border dark:bg-card dark:text-emerald-200 dark:hover:bg-emerald-950/60"
                      href={services.secondaryCtaHref}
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

          {/* Hairline Stats Strip */}
          {services.stats.length > 0 ? (
            <div className="mt-14 border-y border-slate-200/80 py-7 sm:mt-16 dark:border-border/80">
              <div
                className={`grid gap-y-6 divide-slate-200/80 dark:divide-border/80 ${
                  services.stats.length === 1
                    ? "grid-cols-1"
                    : services.stats.length === 2
                      ? "grid-cols-1 sm:grid-cols-2 sm:divide-x"
                      : services.stats.length === 3
                        ? "grid-cols-1 sm:grid-cols-3 sm:divide-x"
                        : "grid-cols-2 sm:divide-x lg:grid-cols-4"
                }`}
              >
                {services.stats.map((stat, idx) => (
                  <div className="px-4 first:pl-0 sm:px-6 lg:px-8" key={`${stat.value}-${idx}`}>
                    <strong
                      className={`block text-3xl text-[#0C2E28] sm:text-[2.3rem] dark:text-white ${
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

      {/* 2. Detailed Services Showcase */}
      {services.services.length > 0 ? (
        <section className="py-16 sm:py-24">
          <div className="mx-auto w-full max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-end gap-5 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                {servicesEyebrow ? (
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                    {servicesEyebrow}
                  </p>
                ) : null}
                <h2
                  className={`text-2xl text-[#10201C] sm:text-[2.25rem] dark:text-white ${headingFontClass}`}
                >
                  {servicesTitle}
                </h2>
              </div>
              {servicesDescription ? (
                <p className="text-[15px] leading-relaxed text-slate-600 lg:col-span-5 dark:text-slate-300">
                  {servicesDescription}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {services.services.map((service, idx) => {
                const category = pickLocalized(locale, service.category);
                const title = pickLocalized(locale, service.title);
                const description = pickLocalized(locale, service.description);
                const ctaLabel = pickLocalized(locale, service.ctaLabel);

                return (
                  <article
                    className="group flex h-full flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-7 shadow-xs transition duration-200 hover:border-emerald-300/80 hover:shadow-md sm:p-9 dark:border-border dark:bg-card dark:hover:border-teal-700"
                    key={service.id || idx}
                  >
                    <div className="space-y-5">
                      <div className="flex items-start justify-between gap-4">
                        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-[#0C2E28] transition-colors group-hover:bg-[#0C2E28] group-hover:text-white dark:bg-emerald-950/70 dark:text-teal-300 dark:group-hover:bg-teal-600 dark:group-hover:text-white">
                          <AboutFeatureIcon className="size-6" name={service.icon} />
                        </span>
                        {category ? (
                          <span className="inline-flex items-center rounded-full border border-slate-200/80 bg-[#FAFBF9] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-600 dark:border-border dark:bg-muted/40 dark:text-slate-300">
                            {category}
                          </span>
                        ) : null}
                      </div>

                      <div className="space-y-2.5">
                        <h3 className="text-xl font-bold tracking-tight text-[#10201C] dark:text-white">
                          {title}
                        </h3>
                        {description ? (
                          <p
                            className={`text-[15px] text-slate-600 dark:text-slate-300 ${
                              isBn ? "leading-[1.82]" : "leading-relaxed"
                            }`}
                          >
                            {description}
                          </p>
                        ) : null}
                      </div>

                      {service.highlights.length > 0 ? (
                        <ul className="space-y-2.5 border-t border-slate-100 pt-5 dark:border-border">
                          {service.highlights.map((bullet, bIdx) => {
                            const text = pickLocalized(locale, bullet);
                            if (!text) return null;
                            return (
                              <li
                                className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200"
                                key={bIdx}
                              >
                                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[#0D9488] dark:bg-emerald-950/70 dark:text-teal-300">
                                  <Check aria-hidden="true" className="size-3.5" />
                                </span>
                                <span>{text}</span>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </div>

                    {ctaLabel ? (
                      <div className="mt-7 border-t border-slate-100 pt-5 dark:border-border">
                        <Link
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0C2E28] transition hover:text-[#0D9488] dark:text-teal-300 dark:hover:text-teal-200"
                          href={service.ctaHref}
                        >
                          <span>{ctaLabel}</span>
                          <Icon name="arrow-right" size={16} />
                        </Link>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* 3. How Care Works Band */}
      {services.careJourneySteps.length > 0 ? (
        <section className="border-y border-slate-200/70 bg-[#F4F7F5] py-16 sm:py-24 dark:border-border/70 dark:bg-[#0b1613]">
          <div className="mx-auto w-full max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-end gap-5 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                {careEyebrow ? (
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                    {careEyebrow}
                  </p>
                ) : null}
                <h2
                  className={`text-2xl text-[#10201C] sm:text-[2.2rem] dark:text-white ${headingFontClass}`}
                >
                  {careTitle}
                </h2>
              </div>
              {careDescription ? (
                <p className="text-[15px] leading-relaxed text-slate-600 lg:col-span-5 dark:text-slate-300">
                  {careDescription}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {services.careJourneySteps.map((step, idx) => (
                <article
                  className="flex h-full flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-7 shadow-2xs dark:border-border dark:bg-card"
                  key={idx}
                >
                  <span className="font-[family-name:var(--font-editorial),Georgia,serif] text-3xl font-medium text-[#0D9488] dark:text-teal-400">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="space-y-2">
                    <h3 className="text-base font-bold tracking-tight text-[#10201C] dark:text-white">
                      {pickLocalized(locale, step.title)}
                    </h3>
                    <p
                      className={`text-sm text-slate-600 dark:text-slate-300 ${
                        isBn ? "leading-[1.8]" : "leading-relaxed"
                      }`}
                    >
                      {pickLocalized(locale, step.description)}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 4. Who We Serve Grid */}
      {services.whoWeServeItems.length > 0 ? (
        <section className="py-16 sm:py-24">
          <div className="mx-auto w-full max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-3">
              {whoEyebrow ? (
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] dark:text-teal-400">
                  {whoEyebrow}
                </p>
              ) : null}
              <h2
                className={`text-2xl text-[#10201C] sm:text-[2.2rem] dark:text-white ${headingFontClass}`}
              >
                {whoTitle}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {services.whoWeServeItems.map((group, idx) => (
                <article
                  className="rounded-2xl border border-slate-200/80 bg-[#FAFBF9] p-7 transition hover:border-emerald-300/80 hover:bg-white hover:shadow-sm dark:border-border dark:bg-card"
                  key={idx}
                >
                  <h3 className="text-base font-bold tracking-tight text-[#10201C] dark:text-white">
                    {pickLocalized(locale, group.title)}
                  </h3>
                  <p
                    className={`mt-2 text-sm text-slate-600 dark:text-slate-300 ${
                      isBn ? "leading-[1.8]" : "leading-relaxed"
                    }`}
                  >
                    {pickLocalized(locale, group.description)}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 5. Closing CTA Banner */}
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
                      href={services.ctaPrimaryHref}
                    >
                      <span>{ctaPrimaryLabel}</span>
                      <Icon name="arrow-right" size={16} />
                    </Link>
                  ) : null}
                  {ctaSecondaryLabel ? (
                    <Link
                      className="inline-flex h-12 items-center justify-center rounded-xl border border-white/30 bg-white/10 px-6 text-sm font-semibold text-white transition hover:bg-white/20"
                      href={services.ctaSecondaryHref}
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
