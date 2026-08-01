import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/auth/crypto";
import { normalizeEmail, normalizePhone } from "../src/lib/auth/normalize";
import { DEFAULT_WEBSITE_BRANDING, DEFAULT_WEBSITE_PAGES } from "../src/lib/cms/defaults";
import {
  PERMISSION_CATALOG,
  ROLE_PRESETS,
  permissionKeysForPatterns,
} from "../src/lib/rbac/catalog";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to seed the database.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

type NavigationSeed = {
  key: string;
  title: string;
  href?: string;
  iconKey?: string;
  order: number;
  depth: number;
  department?: "HEALTHCARE" | "COMMERCE" | "LEARNING" | "WEBSITE" | "SYSTEM";
  requiredPermissionKey?: string;
  parentKey?: string;
  surface: "PUBLIC_SITE" | "USER_DASHBOARD" | "ADMIN_PANEL" | "SUPER_ADMIN_PANEL";
};

const navigationItems: NavigationSeed[] = [
  { key: "public.home", title: "Home", href: "/", iconKey: "home", order: 10, depth: 0, surface: "PUBLIC_SITE" },
  { key: "public.appointment", title: "Doctors & appointment", href: "/appointment", iconKey: "doctor", order: 20, depth: 0, department: "HEALTHCARE", surface: "PUBLIC_SITE" },
  { key: "public.courses", title: "Courses", href: "/courses", iconKey: "learning", order: 30, depth: 0, department: "LEARNING", surface: "PUBLIC_SITE" },
  { key: "public.shop", title: "Shop", href: "/shop", iconKey: "shop", order: 40, depth: 0, department: "COMMERCE", surface: "PUBLIC_SITE" },

  { key: "dashboard.overview", title: "Overview", href: "/dashboard", iconKey: "dashboard", order: 10, depth: 0, surface: "USER_DASHBOARD" },
  { key: "dashboard.healthcare", title: "Healthcare", iconKey: "heart", order: 20, depth: 0, department: "HEALTHCARE", surface: "USER_DASHBOARD" },
  { key: "dashboard.healthcare.appointments", title: "Appointments", href: "/dashboard/healthcare/appointments", order: 10, depth: 1, department: "HEALTHCARE", parentKey: "dashboard.healthcare", surface: "USER_DASHBOARD" },
  { key: "dashboard.healthcare.prescriptions", title: "Prescriptions", href: "/dashboard/healthcare/prescriptions", order: 20, depth: 1, department: "HEALTHCARE", parentKey: "dashboard.healthcare", surface: "USER_DASHBOARD" },
  { key: "dashboard.learning", title: "Learning", iconKey: "learning", order: 30, depth: 0, department: "LEARNING", surface: "USER_DASHBOARD" },
  { key: "dashboard.learning.courses", title: "My courses", href: "/dashboard/learning/courses", order: 10, depth: 1, department: "LEARNING", parentKey: "dashboard.learning", surface: "USER_DASHBOARD" },
  { key: "dashboard.shopping", title: "Shopping", iconKey: "shop", order: 40, depth: 0, department: "COMMERCE", surface: "USER_DASHBOARD" },
  { key: "dashboard.shopping.orders", title: "My orders", href: "/dashboard/shopping/orders", order: 10, depth: 1, department: "COMMERCE", parentKey: "dashboard.shopping", surface: "USER_DASHBOARD" },
  { key: "dashboard.profile", title: "Profile & security", href: "/dashboard/profile", iconKey: "profile", order: 90, depth: 0, department: "SYSTEM", surface: "USER_DASHBOARD" },
  { key: "dashboard.profile.security", title: "Security & sessions", href: "/dashboard/profile/security", order: 10, depth: 1, department: "SYSTEM", parentKey: "dashboard.profile", surface: "USER_DASHBOARD" },

  { key: "admin.overview", title: "Dashboard", href: "/admin", iconKey: "dashboard", order: 10, depth: 0, surface: "ADMIN_PANEL" },
  { key: "admin.healthcare", title: "Doctor & appointment", iconKey: "doctor", order: 20, depth: 0, department: "HEALTHCARE", requiredPermissionKey: "healthcare.appointments.appointment.view", surface: "ADMIN_PANEL" },
  { key: "admin.healthcare.appointments", title: "Appointment management", href: "/admin/healthcare/appointments", order: 10, depth: 1, department: "HEALTHCARE", parentKey: "admin.healthcare", requiredPermissionKey: "healthcare.appointments.appointment.view", surface: "ADMIN_PANEL" },
  { key: "admin.commerce", title: "E-commerce", iconKey: "shop", order: 30, depth: 0, department: "COMMERCE", requiredPermissionKey: "commerce.catalog.product.view", surface: "ADMIN_PANEL" },
  { key: "admin.commerce.products", title: "Product management", href: "/admin/commerce/products", order: 10, depth: 1, department: "COMMERCE", parentKey: "admin.commerce", requiredPermissionKey: "commerce.catalog.product.view", surface: "ADMIN_PANEL" },
  { key: "admin.learning", title: "Course management", iconKey: "learning", order: 40, depth: 0, department: "LEARNING", requiredPermissionKey: "learning.courses.course.view", surface: "ADMIN_PANEL" },
  { key: "admin.learning.courses", title: "Courses", href: "/admin/learning/courses", order: 10, depth: 1, department: "LEARNING", parentKey: "admin.learning", requiredPermissionKey: "learning.courses.course.view", surface: "ADMIN_PANEL" },
  { key: "admin.website", title: "Website management", href: "/admin/website", iconKey: "globe", order: 50, depth: 0, department: "WEBSITE", requiredPermissionKey: "website.cms.content.view", surface: "ADMIN_PANEL" },

  { key: "super.overview", title: "System overview", href: "/super-admin", iconKey: "dashboard", order: 10, depth: 0, department: "SYSTEM", surface: "SUPER_ADMIN_PANEL" },
  { key: "super.administration", title: "Administration", iconKey: "users", order: 20, depth: 0, department: "SYSTEM", surface: "SUPER_ADMIN_PANEL" },
  { key: "super.administration.admins", title: "Admin management", href: "/super-admin/administration/admins", order: 10, depth: 1, department: "SYSTEM", parentKey: "super.administration", requiredPermissionKey: "system.administration.admin.view", surface: "SUPER_ADMIN_PANEL" },
  { key: "super.administration.roles", title: "Roles & permissions", href: "/super-admin/administration/roles", order: 20, depth: 1, department: "SYSTEM", parentKey: "super.administration", requiredPermissionKey: "system.authorization.role.view", surface: "SUPER_ADMIN_PANEL" },
  { key: "super.control", title: "Platform control", iconKey: "settings", order: 30, depth: 0, department: "SYSTEM", surface: "SUPER_ADMIN_PANEL" },
  { key: "super.control.dashboard", title: "User dashboard", href: "/super-admin/control/dashboard", order: 10, depth: 1, department: "SYSTEM", parentKey: "super.control", requiredPermissionKey: "system.navigation.navigation.manage", surface: "SUPER_ADMIN_PANEL" },
  { key: "super.control.public", title: "Public website", href: "/super-admin/control/public-site", order: 20, depth: 1, department: "WEBSITE", parentKey: "super.control", requiredPermissionKey: "website.cms.content.edit", surface: "SUPER_ADMIN_PANEL" },
  { key: "super.audit", title: "Audit logs", href: "/super-admin/audit", iconKey: "clipboard", order: 80, depth: 0, department: "SYSTEM", requiredPermissionKey: "system.audit.audit-log.view", surface: "SUPER_ADMIN_PANEL" },
  { key: "super.security", title: "Security", href: "/super-admin/security", iconKey: "shield", order: 90, depth: 0, department: "SYSTEM", surface: "SUPER_ADMIN_PANEL" },
];

async function seedPermissionsAndRoles(): Promise<void> {
  const phase3SeedMarker = await prisma.systemSetting.findUnique({
    where: { key: "phase3.rbac.seed-version" },
    select: { id: true },
  });
  const firstPhase3Seed = !phase3SeedMarker;

  for (const item of PERMISSION_CATALOG) {
    await prisma.permission.upsert({
      where: { key: item.key },
      update: {
        department: item.department,
        module: item.module,
        resource: item.resource,
        action: item.action,
        description: item.description,
      },
      create: item,
    });
  }

  if (firstPhase3Seed) {
    await prisma.permission.deleteMany({
      where: { key: { notIn: PERMISSION_CATALOG.map((item) => item.key) } },
    });
  }

  const permissions = await prisma.permission.findMany({
    select: { id: true, key: true },
  });
  const permissionsByKey = new Map(permissions.map((item) => [item.key, item.id]));

  for (const [index, preset] of ROLE_PRESETS.entries()) {
    const existing = await prisma.role.findUnique({
      where: { code: preset.code },
      select: { id: true },
    });
    const role = existing
      ? await prisma.role.update({
          where: { id: existing.id },
          data: {
            isSystem: preset.isSystem,
            isAdminRole: preset.isAdminRole,
            isMasterAdmin: preset.isMasterAdmin,
            ...(firstPhase3Seed
              ? {
                  name: preset.name,
                  description: preset.description,
                  status: "ACTIVE" as const,
                  defaultDataScope: preset.defaultDataScope,
                  displayOrder: index * 10,
                  archivedAt: null,
                }
              : {}),
          },
        })
      : await prisma.role.create({
          data: {
            code: preset.code,
            name: preset.name,
            description: preset.description,
            status: "ACTIVE",
            defaultDataScope: preset.defaultDataScope,
            isSystem: preset.isSystem,
            isAdminRole: preset.isAdminRole,
            isMasterAdmin: preset.isMasterAdmin,
            displayOrder: index * 10,
          },
        });

    if (firstPhase3Seed || !existing) {
      const desiredPermissionKeys = permissionKeysForPatterns(preset.patterns);
      const desiredIds = desiredPermissionKeys
        .map((key) => permissionsByKey.get(key))
        .filter((id): id is string => Boolean(id));

      await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
      for (const permissionId of desiredIds) {
        await prisma.rolePermission.create({
          data: {
            roleId: role.id,
            permissionId,
            allowed: true,
          },
        });
      }
    }
  }

  await prisma.systemSetting.upsert({
    where: { key: "phase3.rbac.seed-version" },
    update: { value: { version: 1, appliedAt: new Date().toISOString() } },
    create: {
      key: "phase3.rbac.seed-version",
      value: { version: 1, appliedAt: new Date().toISOString() },
    },
  });
}

async function seedNavigation(): Promise<void> {
  const idsByKey = new Map<string, string>();
  for (const item of navigationItems) {
    const parentId = item.parentKey ? idsByKey.get(item.parentKey) : undefined;
    if (item.parentKey && !parentId) {
      throw new Error(`Navigation parent was not seeded: ${item.parentKey}`);
    }
    const record = await prisma.navigationItem.upsert({
      where: { key: item.key },
      update: {
        surface: item.surface,
        title: item.title,
        href: item.href ?? null,
        iconKey: item.iconKey ?? null,
        order: item.order,
        depth: item.depth,
        department: item.department ?? null,
        requiredPermissionKey: item.requiredPermissionKey ?? null,
        parentId: parentId ?? null,
        isVisible: true,
      },
      create: {
        surface: item.surface,
        key: item.key,
        title: item.title,
        href: item.href ?? null,
        iconKey: item.iconKey ?? null,
        order: item.order,
        depth: item.depth,
        department: item.department ?? null,
        requiredPermissionKey: item.requiredPermissionKey ?? null,
        parentId: parentId ?? null,
        isVisible: true,
      },
      select: { id: true },
    });
    idsByKey.set(item.key, record.id);
  }
}

async function seedSiteConfiguration(): Promise<void> {
  const sections = [
    {
      key: "home.hero",
      page: "home",
      title: "Home hero",
      position: 10,
      content: {
        eyebrow: "Health, fitness & wellness—connected",
        title: "One simple place to care, learn, and live healthier.",
        primaryAction: "/appointment",
      },
    },
    {
      key: "home.departments",
      page: "home",
      title: "Core departments",
      position: 20,
      content: { departments: ["HEALTHCARE", "LEARNING", "COMMERCE"] },
    },
    {
      key: "dashboard.welcome",
      page: "dashboard",
      title: "Dashboard welcome",
      position: 10,
      content: {
        title: "Good afternoon",
        description: "Healthcare, learning, and shopping activity in one simple workspace.",
      },
    },
  ];

  for (const section of sections) {
    await prisma.siteSection.upsert({
      where: { key: section.key },
      update: section,
      create: section,
    });
  }

  await prisma.systemSetting.upsert({
    where: { key: "platform.departments" },
    update: {
      value: {
        healthcare: { enabled: true },
        commerce: { enabled: true },
        learning: { enabled: true },
      },
    },
    create: {
      key: "platform.departments",
      value: {
        healthcare: { enabled: true },
        commerce: { enabled: true },
        learning: { enabled: true },
      },
    },
  });
}

async function seedPhase4WebsiteCms(): Promise<void> {
  const marker = await prisma.systemSetting.findUnique({
    where: { key: "phase4.cms.seed-version" },
    select: { id: true },
  });
  const firstSeed = !marker;

  for (const pageSeed of DEFAULT_WEBSITE_PAGES) {
    const existing = await prisma.websitePage.findUnique({ where: { slug: pageSeed.slug }, select: { id: true } });
    const page = existing
      ? await prisma.websitePage.update({ where: { id: existing.id }, data: { isSystem: pageSeed.isSystem ?? false } })
      : await prisma.websitePage.create({
          data: {
            slug: pageSeed.slug,
            title: pageSeed.title,
            navigationLabel: pageSeed.navigationLabel ?? null,
            excerpt: pageSeed.excerpt,
            status: "PUBLISHED",
            isSystem: pageSeed.isSystem ?? false,
            showInHeader: pageSeed.showInHeader ?? false,
            showInFooter: pageSeed.showInFooter ?? false,
            headerOrder: pageSeed.headerOrder ?? 0,
            footerOrder: pageSeed.footerOrder ?? 0,
            seoTitle: pageSeed.seoTitle ?? pageSeed.title,
            seoDescription: pageSeed.seoDescription ?? pageSeed.excerpt,
            canonicalPath: pageSeed.slug === "home" ? "/" : `/${pageSeed.slug}`,
            publishedAt: new Date(),
          },
        });

    if (firstSeed || !existing) {
      for (const section of pageSeed.sections) {
        await prisma.websiteSection.upsert({
          where: { pageId_key: { pageId: page.id, key: section.key } },
          update: {},
          create: {
            pageId: page.id,
            key: section.key,
            type: section.type,
            title: section.title,
            position: section.position,
            isEnabled: true,
            content: section.content as Prisma.InputJsonValue,
          },
        });
      }
    }
  }

  await prisma.systemSetting.upsert({
    where: { key: "website.branding" },
    update: {},
    create: { key: "website.branding", value: DEFAULT_WEBSITE_BRANDING as Prisma.InputJsonValue },
  });
  await prisma.systemSetting.upsert({
    where: { key: "phase4.cms.seed-version" },
    update: { value: { version: 1, checkedAt: new Date().toISOString() } },
    create: { key: "phase4.cms.seed-version", value: { version: 1, appliedAt: new Date().toISOString() } },
  });
}

async function seedAuthUsers(): Promise<void> {
  const masterAdminRole = await prisma.role.findUniqueOrThrow({ where: { code: "MASTER_ADMIN" } });
  const memberRole = await prisma.role.findUniqueOrThrow({ where: { code: "MEMBER" } });
  const now = new Date();

  const ownerEmailRaw = process.env.INITIAL_SUPER_ADMIN_EMAIL;
  const ownerPassword = process.env.INITIAL_SUPER_ADMIN_PASSWORD;
  if (ownerEmailRaw && ownerPassword) {
    const ownerEmail = normalizeEmail(ownerEmailRaw);
    const existing = await prisma.user.findUnique({ where: { email: ownerEmail }, select: { id: true } });
    const owner = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: {
            name: process.env.INITIAL_SUPER_ADMIN_NAME ?? "Dr. Kawsar Ahmed",
            passwordHash: await hashPassword(ownerPassword),
            passwordChangedAt: now,
            isSuperAdmin: true,
            status: "ACTIVE",
            emailVerifiedAt: now,
          },
        })
      : await prisma.user.create({
          data: {
            name: process.env.INITIAL_SUPER_ADMIN_NAME ?? "Dr. Kawsar Ahmed",
            email: ownerEmail,
            passwordHash: await hashPassword(ownerPassword),
            passwordChangedAt: now,
            emailVerifiedAt: now,
            isSuperAdmin: true,
            status: "ACTIVE",
          },
        });

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: owner.id, roleId: masterAdminRole.id } },
      update: { dataScope: "ALL" },
      create: { userId: owner.id, roleId: masterAdminRole.id, dataScope: "ALL" },
    });
  }

  const memberEmailRaw = process.env.INITIAL_MEMBER_EMAIL;
  const memberPassword = process.env.INITIAL_MEMBER_PASSWORD;
  if (memberEmailRaw && memberPassword) {
    const memberEmail = normalizeEmail(memberEmailRaw);
    const memberPhone = process.env.INITIAL_MEMBER_PHONE
      ? normalizePhone(process.env.INITIAL_MEMBER_PHONE)
      : null;
    const existing = await prisma.user.findUnique({ where: { email: memberEmail }, select: { id: true } });
    const member = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: {
            name: process.env.INITIAL_MEMBER_NAME ?? "Demo Member",
            status: "ACTIVE",
            emailVerifiedAt: now,
            phone: memberPhone,
            phoneVerifiedAt: memberPhone ? now : null,
          },
        })
      : await prisma.user.create({
          data: {
            name: process.env.INITIAL_MEMBER_NAME ?? "Demo Member",
            email: memberEmail,
            phone: memberPhone,
            passwordHash: await hashPassword(memberPassword),
            passwordChangedAt: now,
            emailVerifiedAt: now,
            phoneVerifiedAt: memberPhone ? now : null,
            status: "ACTIVE",
          },
        });

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: member.id, roleId: memberRole.id } },
      update: { dataScope: "OWN" },
      create: { userId: member.id, roleId: memberRole.id, dataScope: "OWN" },
    });
  }
}

async function main(): Promise<void> {
  await seedPermissionsAndRoles();
  await seedNavigation();
  await seedSiteConfiguration();
  await seedPhase4WebsiteCms();
  await seedAuthUsers();
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
