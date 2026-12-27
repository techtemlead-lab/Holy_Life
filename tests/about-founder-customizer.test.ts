import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_SITE_CONTENT,
  SITE_CONTENT_SECTION_KEYS,
  mergeSiteContent,
} from "../src/lib/cms/site-content";
import { SUGGESTED_PUBLIC_NAV_LINKS } from "../src/lib/navigation/public-navbar";
import { localizePublicNavigationLabel } from "../src/lib/i18n/navigation";

const read = (filePath: string) => readFileSync(filePath, "utf8");

test("aboutHolyLife and meetOurFounder are registered section keys with bilingual defaults", () => {
  assert.ok(SITE_CONTENT_SECTION_KEYS.includes("aboutHolyLife"));
  assert.ok(SITE_CONTENT_SECTION_KEYS.includes("meetOurFounder"));

  assert.equal(DEFAULT_SITE_CONTENT.aboutHolyLife.menuLabel.en, "About Holy Life");
  assert.equal(DEFAULT_SITE_CONTENT.aboutHolyLife.heroImage, "/home/trust-care.jpg");
  assert.equal(DEFAULT_SITE_CONTENT.aboutHolyLife.storyImage, "/home-hero-clinic.jpg");
  assert.ok(DEFAULT_SITE_CONTENT.aboutHolyLife.heroTrustNote.en.length > 0);
  assert.ok(DEFAULT_SITE_CONTENT.aboutHolyLife.storyImageCaption.en.length > 0);
  assert.equal(DEFAULT_SITE_CONTENT.meetOurFounder.menuLabel.en, "Meet Our Founder");
  assert.ok(DEFAULT_SITE_CONTENT.aboutHolyLife.storyBlocks.length >= 4);
  assert.ok(DEFAULT_SITE_CONTENT.aboutHolyLife.highlights.length >= 4);
  assert.ok(DEFAULT_SITE_CONTENT.aboutHolyLife.values.length >= 4);
  assert.ok(DEFAULT_SITE_CONTENT.meetOurFounder.pillars.length >= 4);
  assert.equal(DEFAULT_SITE_CONTENT.aboutHolyLife.showFounderSpotlight, true);
  assert.equal(DEFAULT_SITE_CONTENT.meetOurFounder.showFounderMessage, true);
  assert.equal(DEFAULT_SITE_CONTENT.meetOurFounder.showScheduleSection, true);
});

test("mergeSiteContent merges partial overrides, sanitizes URLs, and allows clearing optional lists", () => {
  const merged = mergeSiteContent({
    aboutHolyLife: {
      menuLabel: { en: "Our Story", bn: "আমাদের গল্প" },
      primaryCtaHref: "javascript:alert(1)",
      heroImage: "http://insecure.example.com/photo.jpg",
      storyImage: "javascript:void(0)",
      highlights: [],
      values: [],
      showFounderSpotlight: false,
    },
    meetOurFounder: {
      name: { en: "Dr. Example Founder", bn: "ডা. উদাহরণ" },
      portraitImage: "data:image/svg+xml,<svg/>",
      primaryCtaHref: "//evil.example/book",
      pillars: [],
      showFounderMessage: false,
      showScheduleSection: false,
    },
  });

  assert.equal(merged.aboutHolyLife.menuLabel.en, "Our Story");
  assert.equal(merged.aboutHolyLife.menuLabel.bn, "আমাদের গল্প");
  assert.equal(merged.aboutHolyLife.primaryCtaHref, DEFAULT_SITE_CONTENT.aboutHolyLife.primaryCtaHref);
  assert.equal(merged.aboutHolyLife.heroImage, DEFAULT_SITE_CONTENT.aboutHolyLife.heroImage);
  assert.equal(merged.aboutHolyLife.storyImage, DEFAULT_SITE_CONTENT.aboutHolyLife.storyImage);
  assert.deepEqual(merged.aboutHolyLife.highlights, []);
  assert.deepEqual(merged.aboutHolyLife.values, []);
  assert.equal(merged.aboutHolyLife.showFounderSpotlight, false);
  assert.equal(merged.aboutHolyLife.storyBlocks.length, DEFAULT_SITE_CONTENT.aboutHolyLife.storyBlocks.length);

  assert.equal(merged.meetOurFounder.name.en, "Dr. Example Founder");
  assert.equal(merged.meetOurFounder.portraitImage, DEFAULT_SITE_CONTENT.meetOurFounder.portraitImage);
  assert.equal(merged.meetOurFounder.primaryCtaHref, DEFAULT_SITE_CONTENT.meetOurFounder.primaryCtaHref);
  assert.deepEqual(merged.meetOurFounder.pillars, []);
  assert.equal(merged.meetOurFounder.showFounderMessage, false);
  assert.equal(merged.meetOurFounder.showScheduleSection, false);
});

test("Public header attaches 2 About dropdown options and desktop/mobile menus render them safely", () => {
  assert.equal(localizePublicNavigationLabel("bn", "About Holy Life"), "হলি লাইফ সম্পর্কে");
  assert.equal(localizePublicNavigationLabel("bn", "Meet Our Founder"), "প্রতিষ্ঠাতার সাথে পরিচিত হোন");
  assert.ok(SUGGESTED_PUBLIC_NAV_LINKS.some((link) => link.href === "/about-dr-kawsar-ahmed"));

  const shell = read("src/components/layout/public-shell.tsx");
  assert.match(shell, /getWebsiteContent\(\)/);
  assert.match(shell, /about-holy-life/);
  assert.match(shell, /meet-our-founder/);
  assert.match(shell, /siteContent\.aboutHolyLife\.menuLabel/);
  assert.match(shell, /siteContent\.meetOurFounder\.menuLabel/);

  const desktopNav = read("src/components/layout/public-desktop-nav.tsx");
  assert.match(desktopNav, /createPortal/);
  assert.match(desktopNav, /aria-haspopup="menu"/);
  assert.match(desktopNav, /aria-expanded/);
  assert.match(desktopNav, /role="menu"/);
  assert.match(desktopNav, /\/meet-our-founder/);
  assert.doesNotMatch(desktopNav, /useEffect\(\(\) => close\(\), \[pathname\]\)/);

  const mobileMenu = read("src/components/layout/public-mobile-menu.tsx");
  assert.match(mobileMenu, /item\.children/);
  assert.match(mobileMenu, /collapsedGroups/);
  assert.match(mobileMenu, /\/meet-our-founder/);
  assert.doesNotMatch(mobileMenu, /useEffect\(\(\) => close\(\), \[pathname\]\)/);
});

test("Public About, Founder, and alias routes render customizable views without top switcher bar", () => {
  const dynamicPage = read("src/app/[slug]/page.tsx");
  assert.match(dynamicPage, /AboutHolyLifeView/);
  assert.match(dynamicPage, /getWebsiteContent\(/);
  assert.match(dynamicPage, /\/about-dr-kawsar-ahmed/);

  const founderPage = read("src/app/about-dr-kawsar-ahmed/page.tsx");
  assert.match(founderPage, /MeetOurFounderView/);
  assert.match(founderPage, /getWebsiteContent\(/);

  const aliasPage = read("src/app/meet-our-founder/page.tsx");
  assert.match(aliasPage, /MeetOurFounderView/);
  assert.match(aliasPage, /getWebsiteContent\(/);

  const switcherFile = read("src/components/public/about-section-switcher.tsx");
  assert.doesNotMatch(switcherFile, /AboutSectionSwitcher/);

  const aboutView = read("src/components/public/about-holy-life-view.tsx");
  assert.doesNotMatch(aboutView, /AboutSectionSwitcher/);
  assert.doesNotMatch(aboutView, /0\.75px/);
  assert.match(aboutView, /#0C2E28/);
  assert.match(aboutView, /missionBlock/);
  assert.match(aboutView, /visionBlock/);

  const founderView = read("src/components/public/meet-our-founder-view.tsx");
  assert.doesNotMatch(founderView, /AboutSectionSwitcher/);
  assert.doesNotMatch(founderView, /0\.75px/);

  const preview = read("src/components/cms/website-customizer-preview.tsx");
  assert.doesNotMatch(preview, /Top 2-option Switcher/);

  const sitemap = read("src/app/sitemap.ts");
  assert.match(sitemap, /\/about-dr-kawsar-ahmed/);
  assert.match(sitemap, /\/meet-our-founder/);
});

test("Admin website customizer supports aboutHolyLife and meetOurFounder tabs, previews, and ?tab= links", () => {
  const customizePage = read("src/app/admin/website/customize/page.tsx");
  assert.match(customizePage, /searchParams/);
  assert.match(customizePage, /"aboutHolyLife"/);
  assert.match(customizePage, /"meetOurFounder"/);
  assert.match(customizePage, /initialTab=\{initialTab\}/);

  const preview = read("src/components/cms/website-customizer-preview.tsx");
  assert.match(preview, /activeTab === "aboutHolyLife"/);
  assert.match(preview, /activeTab === "meetOurFounder"/);

  const workspace = read("src/components/cms/website-customizer-workspace.tsx");
  assert.match(workspace, /id:\s*"aboutHolyLife"/);
  assert.match(workspace, /id:\s*"meetOurFounder"/);
  assert.match(workspace, /activeTab === "aboutHolyLife"/);
  assert.match(workspace, /activeTab === "meetOurFounder"/);
  assert.match(workspace, /initialTab/);

  const websiteAdminPage = read("src/app/admin/website/page.tsx");
  assert.match(websiteAdminPage, /customize\?tab=aboutHolyLife/);
  assert.match(websiteAdminPage, /customize\?tab=meetOurFounder/);

  const pageEditor = read("src/app/admin/website/pages/[pageId]/page.tsx");
  assert.match(pageEditor, /customize\?tab=aboutHolyLife/);
  assert.match(pageEditor, /customize\?tab=meetOurFounder/);
});
