import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { readItems, readString } from "@/lib/cms/content";
import type { CmsSectionContent, PublicWebsitePage, PublicWebsiteSection } from "@/lib/cms/types";

const ICONS = new Set<IconName>([
  "activity", "appointment", "arrow-left", "arrow-right", "bell", "book", "calendar", "cart", "chevron-down", "chevron-right", "clipboard", "close", "dashboard", "doctor", "file", "globe", "heart", "home", "inventory", "learning", "lock", "logout", "menu", "message", "package", "permission", "profile", "reports", "search", "settings", "shield", "shop", "users",
]);

function iconName(value: unknown): IconName {
  return typeof value === "string" && ICONS.has(value as IconName) ? (value as IconName) : "heart";
}

function safeHref(value: unknown, fallback = "#"): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (trimmed.startsWith("https://") || trimmed.startsWith("mailto:") || trimmed.startsWith("tel:")) return trimmed;
  return fallback;
}

function SectionHeading({ content }: { content: CmsSectionContent }) {
  const eyebrow = readString(content, "eyebrow");
  const title = readString(content, "title");
  const description = readString(content, "description");
  if (!eyebrow && !title && !description) return null;
  return (
    <div className="public-section-heading">
      {eyebrow ? <span>{eyebrow}</span> : null}
      {title ? <h2>{title}</h2> : null}
      {description ? <p>{description}</p> : null}
    </div>
  );
}

function HeroSection({ section }: { section: PublicWebsiteSection }) {
  const content = section.content;
  const tone = readString(content, "tone", "health");
  const primaryLabel = readString(content, "primaryLabel");
  const secondaryLabel = readString(content, "secondaryLabel");
  return (
    <section className={`cms-hero cms-hero-${tone}`}>
      <div className="public-container cms-hero-grid">
        <div className="cms-hero-copy">
          {readString(content, "eyebrow") ? <span className="public-eyebrow">{readString(content, "eyebrow")}</span> : null}
          <h1>{readString(content, "title", section.title)}</h1>
          {readString(content, "description") ? <p>{readString(content, "description")}</p> : null}
          {primaryLabel || secondaryLabel ? (
            <div className="public-hero-actions">
              {primaryLabel ? <Link className="public-primary-button public-primary-button-large" href={safeHref(content.primaryHref, "/register")}>{primaryLabel}<Icon name="arrow-right" size={18} /></Link> : null}
              {secondaryLabel ? <Link className="public-secondary-button" href={safeHref(content.secondaryHref, "/about")}>{secondaryLabel}</Link> : null}
            </div>
          ) : null}
        </div>
        <div className="cms-hero-panel" aria-hidden="true">
          <div className="cms-hero-panel-mark"><Icon name={tone === "commerce" ? "shop" : tone === "learning" ? "learning" : "heart"} size={34} /></div>
          <strong>{readString(content, "panelTitle", "Care, learn, and live healthier")}</strong>
          <span>{readString(content, "panelDescription", "One trusted account across every Holy Life department.")}</span>
          <div className="cms-hero-panel-lines"><i /><i /><i /></div>
        </div>
      </div>
    </section>
  );
}

function RichTextSection({ section }: { section: PublicWebsiteSection }) {
  const content = section.content;
  const paragraphs = readString(content, "body").split(/\n\s*\n/).map((value) => value.trim()).filter(Boolean);
  return (
    <section className="public-section cms-rich-section">
      <div className="public-container cms-rich-grid">
        <SectionHeading content={content} />
        <div className="cms-rich-copy">{paragraphs.map((paragraph, index) => <p key={`${section.id}-${index}`}>{paragraph}</p>)}</div>
      </div>
    </section>
  );
}

function GridSection({ section, cards = false }: { section: PublicWebsiteSection; cards?: boolean }) {
  const items = readItems(section.content);
  return (
    <section className={`public-section ${cards ? "public-section-soft" : ""}`}>
      <div className="public-container">
        <SectionHeading content={section.content} />
        <div className={cards ? "cms-card-grid" : "public-department-grid"}>
          {items.map((item, index) => {
            const title = typeof item.title === "string" ? item.title : `Item ${index + 1}`;
            const description = typeof item.description === "string" ? item.description : "";
            const label = typeof item.label === "string" ? item.label : "";
            const href = safeHref(item.href);
            const tone = typeof item.tone === "string" ? item.tone : "neutral";
            return (
              <article className={cards ? `cms-content-card cms-tone-${tone}` : `public-department-card cms-tone-${tone}`} key={`${section.id}-${index}`}>
                <span className={cards ? "cms-content-card-icon" : "public-department-icon"}><Icon name={iconName(item.icon)} size={23} /></span>
                <h3>{title}</h3>
                {description ? <p>{description}</p> : null}
                {label && href !== "#" ? <Link href={href}>{label}<Icon name="arrow-right" size={17} /></Link> : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function StatsSection({ section }: { section: PublicWebsiteSection }) {
  const items = readItems(section.content);
  return (
    <section className="public-trust-strip">
      <div className="public-container public-trust-grid">
        {items.map((item, index) => <div key={`${section.id}-${index}`}><strong>{typeof item.value === "string" ? item.value : "—"}</strong><span>{typeof item.label === "string" ? item.label : "Metric"}</span></div>)}
      </div>
    </section>
  );
}

function CtaSection({ section }: { section: PublicWebsiteSection }) {
  const content = section.content;
  const primaryLabel = readString(content, "primaryLabel");
  const secondaryLabel = readString(content, "secondaryLabel");
  return (
    <section className="public-cta-section">
      <div className="public-container public-cta-card">
        <div>{readString(content, "eyebrow") ? <span>{readString(content, "eyebrow")}</span> : null}<h2>{readString(content, "title", section.title)}</h2>{readString(content, "description") ? <p>{readString(content, "description")}</p> : null}</div>
        <div className="public-hero-actions">
          {primaryLabel ? <Link className="public-primary-button public-primary-button-light" href={safeHref(content.primaryHref, "/register")}>{primaryLabel}</Link> : null}
          {secondaryLabel ? <Link className="public-secondary-button public-secondary-button-dark" href={safeHref(content.secondaryHref, "/about")}>{secondaryLabel}</Link> : null}
        </div>
      </div>
    </section>
  );
}

function FaqSection({ section }: { section: PublicWebsiteSection }) {
  const items = readItems(section.content);
  return (
    <section className="public-section public-section-soft">
      <div className="public-container cms-faq-wrap">
        <SectionHeading content={section.content} />
        <div className="cms-faq-list">
          {items.map((item, index) => <details key={`${section.id}-${index}`}><summary>{typeof item.question === "string" ? item.question : "Question"}</summary><p>{typeof item.answer === "string" ? item.answer : ""}</p></details>)}
        </div>
      </div>
    </section>
  );
}

function ContactSection({ section }: { section: PublicWebsiteSection }) {
  const content = section.content;
  const contactItems = [
    { icon: "message" as IconName, label: "Email", value: readString(content, "email"), href: `mailto:${readString(content, "email")}` },
    { icon: "appointment" as IconName, label: "Phone", value: readString(content, "phone"), href: `tel:${readString(content, "phone").replace(/\s/g, "")}` },
    { icon: "home" as IconName, label: "Address", value: readString(content, "address"), href: "#" },
    { icon: "calendar" as IconName, label: "Hours", value: readString(content, "hours"), href: "#" },
  ];
  return (
    <section className="public-section cms-contact-section">
      <div className="public-container cms-contact-grid">
        <SectionHeading content={content} />
        <div className="cms-contact-list">
          {contactItems.filter((item) => item.value).map((item) => (
            <div key={item.label}><span><Icon name={item.icon} size={21} /></span><div><strong>{item.label}</strong>{item.href === "#" ? <p>{item.value}</p> : <Link href={item.href}>{item.value}</Link>}</div></div>
          ))}
        </div>
      </div>
    </section>
  );
}

function renderSection(section: PublicWebsiteSection) {
  switch (section.type) {
    case "HERO": return <HeroSection key={section.id} section={section} />;
    case "RICH_TEXT": return <RichTextSection key={section.id} section={section} />;
    case "FEATURE_GRID": return <GridSection key={section.id} section={section} />;
    case "CARD_GRID": return <GridSection cards key={section.id} section={section} />;
    case "STATS": return <StatsSection key={section.id} section={section} />;
    case "CTA": return <CtaSection key={section.id} section={section} />;
    case "FAQ": return <FaqSection key={section.id} section={section} />;
    case "CONTACT": return <ContactSection key={section.id} section={section} />;
  }
}

export function PublicPageRenderer({
  page,
  insertBeforeFinalCta,
}: {
  page: PublicWebsitePage;
  insertBeforeFinalCta?: ReactNode;
}) {
  const sections = page.sections
    .filter((section) => section.isEnabled)
    .sort((a, b) => a.position - b.position);
  const finalCtaIndex = sections.map((section) => section.type).lastIndexOf("CTA");

  return (
    <>
      {sections.map((section, index) => (
        <Fragment key={section.id}>
          {insertBeforeFinalCta && index === finalCtaIndex ? insertBeforeFinalCta : null}
          {renderSection(section)}
        </Fragment>
      ))}
      {insertBeforeFinalCta && finalCtaIndex === -1 ? insertBeforeFinalCta : null}
    </>
  );
}
