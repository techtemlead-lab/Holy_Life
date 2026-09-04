-- Holy Life V11.38 - client-approved public content + English/light first-visit defaults
-- Additive CMS data alignment only. No destructive schema change and no user-created page deletion.
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "WebsitePage" WHERE "slug" IN ('home','about','programs') AND "isSystem" = FALSE) THEN
    RAISE EXCEPTION 'V11.38 requires home/about/programs to remain Holy Life system pages.';
  END IF;
  IF EXISTS (SELECT 1 FROM "WebsitePage" WHERE "slug" IN ('services','packages') AND "isSystem" = FALSE) THEN
    RAISE EXCEPTION 'V11.38 will not overwrite a user-created services or packages page.';
  END IF;
END $$;

INSERT INTO "SystemSetting" ("id", "key", "value", "isSecret", "createdAt", "updatedAt")
VALUES ('v1138-website-branding', 'website.branding', '{"name":"Holy Life","tagline":"An Integrated Health, Fitness & Wellness Platform","supportEmail":"techtemlead@gmail.com","supportPhone":"+8801790789691","address":"Rangpur, Bangladesh","hours":"Every day, 8:00 AM–10:00 PM"}'::jsonb, FALSE, NOW(), NOW())
ON CONFLICT ("key") DO UPDATE
SET "value" = COALESCE("SystemSetting"."value", '{}'::jsonb) || '{"name":"Holy Life","tagline":"An Integrated Health, Fitness & Wellness Platform"}'::jsonb,
    "updatedAt" = NOW();

-- home page metadata
INSERT INTO "WebsitePage" ("id", "slug", "title", "navigationLabel", "excerpt", "status", "isSystem", "showInHeader", "showInFooter", "headerOrder", "footerOrder", "seoTitle", "seoDescription", "canonicalPath", "publishedAt", "createdAt", "updatedAt")
VALUES ('v1138-page-home', 'home', 'Home', 'Home', 'Doctor-led preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching in one integrated platform.', 'PUBLISHED', TRUE, TRUE, FALSE, 10, 0, 'Holy Life — Integrated Health, Fitness & Wellness Platform', 'Prevent. Progress. Prosper. Holy Life combines preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching in one doctor-led platform.', '/', NOW(), NOW(), NOW())
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "navigationLabel" = EXCLUDED."navigationLabel",
  "excerpt" = EXCLUDED."excerpt",
  "status" = 'PUBLISHED',
  "isSystem" = TRUE,
  "showInHeader" = EXCLUDED."showInHeader",
  "showInFooter" = EXCLUDED."showInFooter",
  "headerOrder" = EXCLUDED."headerOrder",
  "footerOrder" = EXCLUDED."footerOrder",
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "canonicalPath" = EXCLUDED."canonicalPath",
  "publishedAt" = COALESCE("WebsitePage"."publishedAt", NOW()),
  "archivedAt" = NULL,
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-home-hero', "id", 'hero', 'HERO', 'Home hero', 10, TRUE, '{"eyebrow":"Prevent. Progress. Prosper.","title":"An Integrated Health, Fitness & Wellness Platform","description":"Holy Life is a doctor-led platform for evidence-based preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching—designed to support healthier, sustainable lifestyles.","primaryLabel":"Book a consultation","primaryHref":"/appointment","secondaryLabel":"Explore our services","secondaryHref":"/services","tone":"health","imageUrl":"/api/media/hero-health?v=11372"}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'home'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-home-about', "id", 'about', 'RICH_TEXT', 'About Holy Life', 20, TRUE, '{"eyebrow":"About Holy Life","title":"Doctor-led, evidence-based support for healthier living.","body":"Holy Life is a doctor-led Integrated Health, Fitness & Wellness Platform committed to promoting healthier lifestyles through evidence-based preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching.\n\nOur mission is to reduce the burden of non-communicable diseases (NCDs) by empowering individuals and organizations to adopt sustainable healthy lifestyle practices. We also provide evidence-based, holistic and integrated healthcare along with conventional medical care."}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'home'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-home-solution', "id", 'solution', 'CARD_GRID', 'Our solution', 30, TRUE, '{"eyebrow":"Our solution","title":"Integrated support across the full lifestyle journey","description":"Holy Life brings assessment, consultation, coaching, and follow-up together so members can move from risk awareness to sustainable action.","items":[{"title":"Holistic Health Assessment","icon":"activity","tone":"health"},{"title":"Medical Consultation (Online/Offline)","icon":"doctor","tone":"health"},{"title":"Personalized Nutrition Guidance","icon":"clipboard","tone":"learning"},{"title":"Fitness & Exercise Coaching","icon":"heart","tone":"learning"},{"title":"Weight Management Program","icon":"reports","tone":"health"},{"title":"Sleep & Stress Management","icon":"moon","tone":"learning"},{"title":"Habit Change Tracking & Coaching","icon":"dashboard","tone":"health"},{"title":"Regular Follow-up & Continuous Support","icon":"message","tone":"health"}]}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'home'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-home-why', "id", 'why', 'CARD_GRID', 'Why Holy Life', 40, TRUE, '{"eyebrow":"Why Holy Life?","title":"A preventive, holistic and practical model of care","items":[{"title":"Doctor-led and evidence-based management","icon":"doctor","tone":"health"},{"title":"Holistic and Integrated Health Care System","icon":"heart","tone":"health"},{"title":"Preventive Healthcare centric approach","icon":"shield","tone":"health"},{"title":"Conventional, Functional and Lifestyle Medicine Integration","icon":"activity","tone":"learning"},{"title":"Integrated services for physical, mental and spiritual well-being","icon":"profile","tone":"learning"},{"title":"Affordable and sustainable health development model","icon":"reports","tone":"commerce"}]}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'home'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-home-audience', "id", 'audience', 'CARD_GRID', 'Who can join', 50, TRUE, '{"eyebrow":"Who can join?","title":"Built for adults at different stages of their health journey","items":[{"title":"Adult men and women","description":"Any adult seeking structured support for a healthier lifestyle."},{"title":"People with diabetes and high blood pressure","description":"Lifestyle support alongside appropriate medical care."},{"title":"Overweight or obese individuals","description":"Structured weight, nutrition, movement, and follow-up support."},{"title":"Corporate officials and employees","description":"Individual and workplace-focused preventive wellness support."},{"title":"Students, youth and housewives","description":"Practical guidance for sustainable daily health habits."},{"title":"Senior citizens with co-morbidities","description":"Integrated support designed around ongoing health needs."}]}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'home'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-home-cta', "id", 'cta', 'CTA', 'Home call to action', 90, TRUE, '{"eyebrow":"Live healthy, stay fit","title":"Start with a clear, preventive next step.","description":"Explore Holy Life services, packages, and doctor-led support for sustainable health improvement.","primaryLabel":"Explore services","primaryHref":"/services","secondaryLabel":"View packages","secondaryHref":"/packages"}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'home'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

-- about page metadata
INSERT INTO "WebsitePage" ("id", "slug", "title", "navigationLabel", "excerpt", "status", "isSystem", "showInHeader", "showInFooter", "headerOrder", "footerOrder", "seoTitle", "seoDescription", "canonicalPath", "publishedAt", "createdAt", "updatedAt")
VALUES ('v1138-page-about', 'about', 'About Holy Life', 'About', 'A doctor-led integrated platform focused on prevention, lifestyle modification, and evidence-based holistic healthcare.', 'PUBLISHED', TRUE, TRUE, TRUE, 20, 10, 'About Holy Life — Doctor-led Integrated Wellness', 'Learn how Holy Life combines preventive healthcare, lifestyle medicine, fitness, nutrition, and wellness coaching to support sustainable healthier living.', '/about', NOW(), NOW(), NOW())
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "navigationLabel" = EXCLUDED."navigationLabel",
  "excerpt" = EXCLUDED."excerpt",
  "status" = 'PUBLISHED',
  "isSystem" = TRUE,
  "showInHeader" = EXCLUDED."showInHeader",
  "showInFooter" = EXCLUDED."showInFooter",
  "headerOrder" = EXCLUDED."headerOrder",
  "footerOrder" = EXCLUDED."footerOrder",
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "canonicalPath" = EXCLUDED."canonicalPath",
  "publishedAt" = COALESCE("WebsitePage"."publishedAt", NOW()),
  "archivedAt" = NULL,
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-about-hero', "id", 'hero', 'HERO', 'About hero', 10, TRUE, '{"eyebrow":"About Holy Life","title":"Doctor-led integrated care built around prevention and sustainable lifestyle change.","description":"Holy Life combines preventive healthcare, lifestyle medicine, fitness, nutrition, wellness coaching, and conventional medical care in one connected platform.","primaryLabel":"Explore our services","primaryHref":"/services","secondaryLabel":"Meet our experts","secondaryHref":"/our-expertise","tone":"health","imageUrl":"/api/media/hero-about?v=11372"}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'about'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-about-problem', "id", 'problem', 'RICH_TEXT', 'Problem statement', 20, TRUE, '{"eyebrow":"Problem statement","title":"The growing burden of lifestyle-related chronic disease needs earlier action.","body":"Bangladesh is experiencing a rapid rise in non-communicable diseases (NCDs), including diabetes, hypertension, obesity, cardiovascular diseases, and other lifestyle-related conditions. While most people seek medical care only after developing illness, access to comprehensive preventive healthcare and integrated lifestyle management services remains limited. As a result, opportunities for early detection, risk reduction, and long-term health improvement are often missed, leading to a growing burden of chronic disease, reduced quality of life, and increased healthcare costs."}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'about'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-about-mission', "id", 'mission', 'RICH_TEXT', 'Mission', 30, TRUE, '{"eyebrow":"Our mission","title":"Empower people and organizations to build sustainable healthy lifestyles.","body":"Our mission is to reduce the burden of non-communicable diseases (NCDs) by empowering individuals and organizations to adopt sustainable healthy lifestyle practices. We also provide evidence-based, holistic and integrated healthcare along with conventional medical care."}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'about'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-about-vision', "id", 'vision', 'RICH_TEXT', 'Vision', 40, TRUE, '{"eyebrow":"Our vision","title":"Transform lives through prevention, lifestyle modification, and integrated healthcare.","body":"To become Bangladesh''s leading doctor-led integrated health, fitness and wellness platform, transforming lives through prevention, lifestyle modification and evidence-based holistic and integrated healthcare."}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'about'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-about-conclusion', "id", 'conclusion', 'RICH_TEXT', 'Our belief', 50, TRUE, '{"eyebrow":"Our belief","title":"Health is built through care, lifestyle, movement, nutrition, well-being, and continuous monitoring.","body":"Holy Life believes that a healthy life can be achieved not only through medical treatment but also through the right lifestyle, regular physical activity, a balanced diet, mental well-being and continuous health monitoring. Our goal is to make individuals, families, and society healthy and happy.\n\nLive healthy, stay fit."}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'about'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

-- services page metadata
INSERT INTO "WebsitePage" ("id", "slug", "title", "navigationLabel", "excerpt", "status", "isSystem", "showInHeader", "showInFooter", "headerOrder", "footerOrder", "seoTitle", "seoDescription", "canonicalPath", "publishedAt", "createdAt", "updatedAt")
VALUES ('v1138-page-services', 'services', 'Our Services', 'Services', 'Integrated preventive healthcare, consultation, nutrition, fitness, mental well-being, awareness, and digital health support.', 'PUBLISHED', TRUE, FALSE, TRUE, 0, 35, 'Our Services — Holy Life', 'Explore Holy Life health assessment, integrated medicine consultation, nutrition, fitness, mental well-being, health awareness, and digital health support services.', '/services', NOW(), NOW(), NOW())
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "navigationLabel" = EXCLUDED."navigationLabel",
  "excerpt" = EXCLUDED."excerpt",
  "status" = 'PUBLISHED',
  "isSystem" = TRUE,
  "showInHeader" = EXCLUDED."showInHeader",
  "showInFooter" = EXCLUDED."showInFooter",
  "headerOrder" = EXCLUDED."headerOrder",
  "footerOrder" = EXCLUDED."footerOrder",
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "canonicalPath" = EXCLUDED."canonicalPath",
  "publishedAt" = COALESCE("WebsitePage"."publishedAt", NOW()),
  "archivedAt" = NULL,
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-services-hero', "id", 'hero', 'HERO', 'Services hero', 10, TRUE, '{"eyebrow":"Our services","title":"Integrated services for prevention, progress, and sustainable well-being.","description":"Holy Life combines assessment, medical consultation, nutrition, fitness, mental well-being, awareness, and digital follow-up through one doctor-led platform.","primaryLabel":"Book a consultation","primaryHref":"/appointment","secondaryLabel":"View packages","secondaryHref":"/packages","tone":"health","imageUrl":"/api/media/hero-health?v=11372"}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'services'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-services-service-grid', "id", 'service-grid', 'CARD_GRID', 'Service areas', 20, TRUE, '{"eyebrow":"Our services","title":"Support across assessment, treatment, lifestyle, and follow-up","items":[{"title":"Holistic Health Assessment","icon":"activity","tone":"health","details":["Blood Pressure","Blood Glucose","BMI & Body Composition","Waist Circumference","Sleep quality and mental stress","Lifestyle Risk Assessment"]},{"title":"Integrated Medicine Consultation","icon":"doctor","tone":"health","details":["Individual Health Assessment","Chronic Disease Management","Personalized Lifestyle Prescription"]},{"title":"Nutrition & Weight Management","icon":"clipboard","tone":"learning","details":["Personalized Nutrition Planning","Healthy Eating Workshops","Weight Reduction Programs"]},{"title":"Physical Fitness","icon":"heart","tone":"learning","details":["Exercise Prescription","Workplace Fitness Sessions","Functional Fitness Assessment"]},{"title":"Mental Well-being","icon":"profile","tone":"learning","details":["Stress Management","Sleep Health","Mindfulness & Resilience Sessions"]},{"title":"Health Awareness","icon":"learning","tone":"health","details":["Seminars","Workshops","Awareness Campaigns","Monthly Wellness Talks"]},{"title":"Digital Health Support","icon":"monitor","tone":"health","details":["Online Consultation","Follow-up Coaching","Health Progress Monitoring"]}]}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'services'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-services-cta', "id", 'cta', 'CTA', 'Services CTA', 30, TRUE, '{"eyebrow":"Choose your next step","title":"Start with the service or package that matches your health goal.","primaryLabel":"Book consultation","primaryHref":"/appointment","secondaryLabel":"Compare packages","secondaryHref":"/packages"}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'services'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

-- programs page metadata
INSERT INTO "WebsitePage" ("id", "slug", "title", "navigationLabel", "excerpt", "status", "isSystem", "showInHeader", "showInFooter", "headerOrder", "footerOrder", "seoTitle", "seoDescription", "canonicalPath", "publishedAt", "createdAt", "updatedAt")
VALUES ('v1138-page-programs', 'programs', 'Wellness Programs', 'Programs', 'Structured wellness programs that connect professional guidance with practical habits and regular follow-up.', 'PUBLISHED', TRUE, FALSE, TRUE, 0, 40, NULL, NULL, '/programs', NOW(), NOW(), NOW())
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "navigationLabel" = EXCLUDED."navigationLabel",
  "excerpt" = EXCLUDED."excerpt",
  "status" = 'PUBLISHED',
  "isSystem" = TRUE,
  "showInHeader" = EXCLUDED."showInHeader",
  "showInFooter" = EXCLUDED."showInFooter",
  "headerOrder" = EXCLUDED."headerOrder",
  "footerOrder" = EXCLUDED."footerOrder",
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "canonicalPath" = EXCLUDED."canonicalPath",
  "publishedAt" = COALESCE("WebsitePage"."publishedAt", NOW()),
  "archivedAt" = NULL,
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-programs-hero', "id", 'hero', 'HERO', 'Programs hero', 10, TRUE, '{"eyebrow":"Wellness programs","title":"Structured support for sustainable lifestyle change.","description":"Combine professional guidance, personalized plans, progress tracking, coaching, and regular follow-up around real health goals.","primaryLabel":"Explore services","primaryHref":"/services","secondaryLabel":"View packages","secondaryHref":"/packages","tone":"learning","imageUrl":"/api/media/hero-health?v=11372"}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'programs'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-programs-programs', "id", 'programs', 'CARD_GRID', 'Program list', 20, TRUE, '{"eyebrow":"Program areas","title":"Support built around real lifestyle goals","items":[{"title":"Weight Management Program","description":"Nutrition, activity, tracking, and regular follow-up for sustainable weight improvement."},{"title":"Personalized Nutrition Guidance","description":"Practical nutrition planning aligned with individual health needs and goals."},{"title":"Fitness & Exercise Coaching","description":"Exercise guidance and coaching designed to support safe, repeatable movement."},{"title":"Sleep & Stress Management","description":"Structured support for sleep health, stress management, and resilience."},{"title":"Habit Change Tracking & Coaching","description":"Track meaningful habits and receive coaching to support consistency."},{"title":"Regular Follow-up & Continuous Support","description":"Ongoing review and support to help maintain progress over time."}]}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'programs'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

-- packages page metadata
INSERT INTO "WebsitePage" ("id", "slug", "title", "navigationLabel", "excerpt", "status", "isSystem", "showInHeader", "showInFooter", "headerOrder", "footerOrder", "seoTitle", "seoDescription", "canonicalPath", "publishedAt", "createdAt", "updatedAt")
VALUES ('v1138-page-packages', 'packages', 'Our Packages', 'Packages', 'Flexible monthly, yearly, and corporate wellness packages for different levels of support.', 'PUBLISHED', TRUE, FALSE, TRUE, 0, 45, 'Wellness Packages — Holy Life', 'Compare Holy Life Basic, Standard, Premium, and Corporate wellness packages.', '/packages', NOW(), NOW(), NOW())
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "navigationLabel" = EXCLUDED."navigationLabel",
  "excerpt" = EXCLUDED."excerpt",
  "status" = 'PUBLISHED',
  "isSystem" = TRUE,
  "showInHeader" = EXCLUDED."showInHeader",
  "showInFooter" = EXCLUDED."showInFooter",
  "headerOrder" = EXCLUDED."headerOrder",
  "footerOrder" = EXCLUDED."footerOrder",
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "canonicalPath" = EXCLUDED."canonicalPath",
  "publishedAt" = COALESCE("WebsitePage"."publishedAt", NOW()),
  "archivedAt" = NULL,
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-packages-hero', "id", 'hero', 'HERO', 'Packages hero', 10, TRUE, '{"eyebrow":"Our packages","title":"Choose a level of support that fits your health journey.","description":"Holy Life offers monthly, yearly, and corporate options that combine consultation, assessment, guidance, and follow-up.","primaryLabel":"Book a consultation","primaryHref":"/appointment","secondaryLabel":"Explore services","secondaryHref":"/services","tone":"health","imageUrl":"/api/media/hero-health?v=11372"}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'packages'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-packages-package-grid', "id", 'package-grid', 'CARD_GRID', 'Package options', 20, TRUE, '{"eyebrow":"Package options","title":"Practical support from essential follow-up to year-round progress tracking","items":[{"title":"Basic Package","meta":"BDT 1,000/month","tone":"health","icon":"heart","details":["Consultation","Blood Pressure","Blood Sugar","BMI","Waist-to-Hip Ratio (WHR)","Lifestyle assessment","Diet and exercise guideline","Regular follow-up"]},{"title":"Standard Package","meta":"BDT 1,500/month","tone":"learning","icon":"activity","details":["Everything in Basic Package","Body composition","WhatsApp support"]},{"title":"Premium Package","meta":"BDT 10,000/year","tone":"commerce","icon":"reports","details":["Everything in Standard Package","Progress tracking","Customized plans"]},{"title":"Corporate Package","meta":"Corporate wellness","tone":"health","icon":"users","details":["Employee health screening","Workshops / seminars","Doctor consultations","Fitness sessions"]}]}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'packages'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

INSERT INTO "WebsiteSection" ("id", "pageId", "key", "type", "title", "position", "isEnabled", "content", "createdAt", "updatedAt")
SELECT 'v1138-section-packages-cta', "id", 'cta', 'CTA', 'Packages CTA', 30, TRUE, '{"eyebrow":"Need help choosing?","title":"Talk with Holy Life about the package that best matches your needs.","primaryLabel":"Book consultation","primaryHref":"/appointment","secondaryLabel":"Contact Holy Life","secondaryHref":"/contact"}'::jsonb, NOW(), NOW() FROM "WebsitePage" WHERE "slug" = 'packages'
ON CONFLICT ("pageId", "key") DO UPDATE SET
  "type" = EXCLUDED."type",
  "title" = EXCLUDED."title",
  "position" = EXCLUDED."position",
  "isEnabled" = TRUE,
  "content" = EXCLUDED."content",
  "updatedAt" = NOW();

-- Disable superseded Holy Life starter sections without deleting CMS history or custom sections.
UPDATE "WebsiteSection" SET "isEnabled" = FALSE, "updatedAt" = NOW()
WHERE "pageId" = (SELECT "id" FROM "WebsitePage" WHERE "slug" = 'home')
  AND "key" IN ('trust', 'departments', 'journey');

UPDATE "WebsiteSection" SET "isEnabled" = FALSE, "updatedAt" = NOW()
WHERE "pageId" = (SELECT "id" FROM "WebsitePage" WHERE "slug" = 'about')
  AND "key" IN ('values');

COMMIT;
