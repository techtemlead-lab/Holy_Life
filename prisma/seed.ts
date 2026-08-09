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
  { key: "dashboard.activity", title: "Activity", href: "/dashboard/activity", iconKey: "activity", order: 50, depth: 0, department: "SYSTEM", surface: "USER_DASHBOARD" },
  { key: "dashboard.payments", title: "Payments", href: "/dashboard/payments", iconKey: "file", order: 60, depth: 0, department: "SYSTEM", surface: "USER_DASHBOARD" },
  { key: "dashboard.saved", title: "Saved items", href: "/dashboard/saved", iconKey: "heart", order: 70, depth: 0, department: "SYSTEM", surface: "USER_DASHBOARD" },
  { key: "dashboard.notifications", title: "Notifications", href: "/dashboard/notifications", iconKey: "bell", order: 80, depth: 0, department: "SYSTEM", surface: "USER_DASHBOARD" },
  { key: "dashboard.profile", title: "Profile & security", href: "/dashboard/profile", iconKey: "profile", order: 90, depth: 0, department: "SYSTEM", surface: "USER_DASHBOARD" },
  { key: "dashboard.profile.addresses", title: "Address book", href: "/dashboard/profile/addresses", order: 10, depth: 1, department: "SYSTEM", parentKey: "dashboard.profile", surface: "USER_DASHBOARD" },
  { key: "dashboard.profile.security", title: "Security & sessions", href: "/dashboard/profile/security", order: 20, depth: 1, department: "SYSTEM", parentKey: "dashboard.profile", surface: "USER_DASHBOARD" },

  { key: "admin.overview", title: "Dashboard", href: "/admin", iconKey: "dashboard", order: 10, depth: 0, surface: "ADMIN_PANEL" },
  { key: "admin.healthcare", title: "Doctor & appointment", iconKey: "doctor", order: 20, depth: 0, department: "HEALTHCARE", requiredPermissionKey: "healthcare.appointments.appointment.view", surface: "ADMIN_PANEL" },
  { key: "admin.healthcare.doctors", title: "Doctors", href: "/admin/healthcare/doctors", order: 5, depth: 1, department: "HEALTHCARE", parentKey: "admin.healthcare", requiredPermissionKey: "healthcare.doctors.doctor.view", surface: "ADMIN_PANEL" },
  { key: "admin.healthcare.departments", title: "Departments", href: "/admin/healthcare/departments", order: 6, depth: 1, department: "HEALTHCARE", parentKey: "admin.healthcare", requiredPermissionKey: "healthcare.doctors.department.view", surface: "ADMIN_PANEL" },
  { key: "admin.healthcare.schedules", title: "Schedules", href: "/admin/healthcare/schedules", order: 8, depth: 1, department: "HEALTHCARE", parentKey: "admin.healthcare", requiredPermissionKey: "healthcare.doctors.schedule.manage", surface: "ADMIN_PANEL" },
  { key: "admin.healthcare.appointments", title: "Appointment management", href: "/admin/healthcare/appointments", order: 10, depth: 1, department: "HEALTHCARE", parentKey: "admin.healthcare", requiredPermissionKey: "healthcare.appointments.appointment.view", surface: "ADMIN_PANEL" },
  { key: "admin.healthcare.patients", title: "Patients", href: "/admin/healthcare/patients", order: 20, depth: 1, department: "HEALTHCARE", parentKey: "admin.healthcare", requiredPermissionKey: "healthcare.patients.patient.view", surface: "ADMIN_PANEL" },
  { key: "admin.healthcare.clinical-records", title: "Clinical records", href: "/admin/healthcare/patients/records", order: 22, depth: 1, department: "HEALTHCARE", parentKey: "admin.healthcare", requiredPermissionKey: "healthcare.patients.clinical-record.view", surface: "ADMIN_PANEL" },
  { key: "admin.healthcare.prescriptions", title: "Prescriptions", href: "/admin/healthcare/prescriptions", order: 24, depth: 1, department: "HEALTHCARE", parentKey: "admin.healthcare", requiredPermissionKey: "healthcare.prescriptions.prescription.view", surface: "ADMIN_PANEL" },
  { key: "admin.commerce", title: "E-commerce", iconKey: "shop", order: 30, depth: 0, department: "COMMERCE", requiredPermissionKey: "commerce.catalog.product.view", surface: "ADMIN_PANEL" },
  { key: "admin.commerce.products", title: "Product management", href: "/admin/commerce/products", order: 10, depth: 1, department: "COMMERCE", parentKey: "admin.commerce", requiredPermissionKey: "commerce.catalog.product.view", surface: "ADMIN_PANEL" },
  { key: "admin.commerce.categories", title: "Categories & brands", href: "/admin/commerce/products/categories", order: 12, depth: 1, department: "COMMERCE", parentKey: "admin.commerce", requiredPermissionKey: "commerce.catalog.category.manage", surface: "ADMIN_PANEL" },
  { key: "admin.commerce.inventory", title: "Inventory", href: "/admin/commerce/products/inventory", order: 14, depth: 1, department: "COMMERCE", parentKey: "admin.commerce", requiredPermissionKey: "commerce.inventory.stock.view", surface: "ADMIN_PANEL" },
  { key: "admin.commerce.orders", title: "Order management", href: "/admin/commerce/orders", order: 20, depth: 1, department: "COMMERCE", parentKey: "admin.commerce", requiredPermissionKey: "commerce.orders.order.view", surface: "ADMIN_PANEL" },
  { key: "admin.commerce.coupons", title: "Coupons", href: "/admin/commerce/coupons", order: 30, depth: 1, department: "COMMERCE", parentKey: "admin.commerce", requiredPermissionKey: "commerce.catalog.coupon.manage", surface: "ADMIN_PANEL" },
  { key: "admin.commerce.shipping", title: "Shipping settings", href: "/admin/commerce/settings", order: 40, depth: 1, department: "COMMERCE", parentKey: "admin.commerce", requiredPermissionKey: "commerce.shipping.shipping.manage", surface: "ADMIN_PANEL" },
  { key: "admin.commerce.reviews", title: "Reviews", href: "/admin/commerce/reviews", order: 50, depth: 1, department: "COMMERCE", parentKey: "admin.commerce", requiredPermissionKey: "commerce.catalog.product.edit", surface: "ADMIN_PANEL" },
  { key: "admin.commerce.reports", title: "Commerce reports", href: "/admin/commerce/reports", order: 60, depth: 1, department: "COMMERCE", parentKey: "admin.commerce", requiredPermissionKey: "commerce.reports.commerce-report.view", surface: "ADMIN_PANEL" },
  { key: "admin.learning", title: "Course management", iconKey: "learning", order: 40, depth: 0, department: "LEARNING", requiredPermissionKey: "learning.courses.course.view", surface: "ADMIN_PANEL" },
  { key: "admin.learning.courses", title: "Courses", href: "/admin/learning/courses", order: 10, depth: 1, department: "LEARNING", parentKey: "admin.learning", requiredPermissionKey: "learning.courses.course.view", surface: "ADMIN_PANEL" },
  { key: "admin.learning.enrollments", title: "Enrollments", href: "/admin/learning/enrollments", order: 20, depth: 1, department: "LEARNING", parentKey: "admin.learning", requiredPermissionKey: "learning.enrollments.enrollment.view", surface: "ADMIN_PANEL" },
  { key: "admin.learning.assessments", title: "Assessments", href: "/admin/learning/assessments", order: 30, depth: 1, department: "LEARNING", parentKey: "admin.learning", requiredPermissionKey: "learning.assessments.quiz.manage", surface: "ADMIN_PANEL" },
  { key: "admin.learning.certificates", title: "Certificates", href: "/admin/learning/certificates", order: 40, depth: 1, department: "LEARNING", parentKey: "admin.learning", requiredPermissionKey: "learning.certificates.certificate.issue", surface: "ADMIN_PANEL" },
  { key: "admin.website", title: "Website management", href: "/admin/website", iconKey: "globe", order: 50, depth: 0, department: "WEBSITE", requiredPermissionKey: "website.cms.content.view", surface: "ADMIN_PANEL" },
  { key: "admin.messages", title: "Communications", href: "/admin/messages", iconKey: "message", order: 55, depth: 0, department: "SYSTEM", requiredPermissionKey: "system.messaging.campaign.view", surface: "ADMIN_PANEL" },
  { key: "admin.finance", title: "Finance & reports", iconKey: "reports", order: 60, depth: 0, department: "SYSTEM", surface: "ADMIN_PANEL" },
  { key: "admin.finance.payments", title: "Manual payments", href: "/admin/finance/payments", order: 10, depth: 1, department: "SYSTEM", parentKey: "admin.finance", requiredPermissionKey: "system.finance.payment.view", surface: "ADMIN_PANEL" },
  { key: "admin.finance.transactions", title: "Transactions", href: "/admin/finance/transactions", order: 20, depth: 1, department: "SYSTEM", parentKey: "admin.finance", requiredPermissionKey: "system.finance.payment.view", surface: "ADMIN_PANEL" },
  { key: "admin.finance.reports", title: "Revenue reports", href: "/admin/reports", order: 30, depth: 1, department: "SYSTEM", parentKey: "admin.finance", requiredPermissionKey: "system.reports.financial-report.view", surface: "ADMIN_PANEL" },
  { key: "admin.notifications", title: "Notifications", href: "/admin/notifications", iconKey: "bell", order: 70, depth: 0, department: "SYSTEM", requiredPermissionKey: "system.notifications.notification.manage", surface: "ADMIN_PANEL" },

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


async function seedPhase5Healthcare(): Promise<void> {
  const departments = [
    {
      code: "LIFESTYLE_MEDICINE",
      slug: "lifestyle-medicine",
      name: "Lifestyle Medicine",
      description: "Doctor-led prevention, metabolic health, and sustainable lifestyle care.",
      displayOrder: 10,
    },
    {
      code: "NUTRITION",
      slug: "nutrition",
      name: "Nutrition & Dietetics",
      description: "Evidence-based nutrition assessment and follow-up care.",
      displayOrder: 20,
    },
    {
      code: "FITNESS_REHAB",
      slug: "fitness-rehab",
      name: "Fitness & Rehabilitation",
      description: "Safe movement, fitness assessment, and rehabilitation support.",
      displayOrder: 30,
    },
  ];

  const departmentByCode = new Map<string, string>();
  for (const item of departments) {
    const department = await prisma.medicalDepartment.upsert({
      where: { code: item.code },
      update: { ...item, isActive: true },
      create: { ...item, isActive: true },
      select: { id: true },
    });
    departmentByCode.set(item.code, department.id);
  }

  const owner = await prisma.user.findFirst({
    where: { isSuperAdmin: true, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true, phone: true },
  });

  const doctorSeeds = [
    {
      code: "DOC-0001",
      slug: "dr-kawsar-ahmed",
      name: "Dr. Kawsar Ahmed",
      email: owner?.email ?? null,
      phone: owner?.phone ?? null,
      userId: owner?.id ?? null,
      departmentCode: "LIFESTYLE_MEDICINE",
      designation: "Consultant Physician",
      specialization: "Lifestyle Medicine & Metabolic Health",
      qualifications: "MBBS · Lifestyle Medicine Practitioner",
      experienceYears: 12,
      bio: "Doctor-led consultation focused on prevention, diabetes risk, weight management, sleep, and sustainable lifestyle change.",
      consultationFee: new Prisma.Decimal(1000),
      followUpFee: new Prisma.Decimal(700),
      roomLabel: "Consultation Room 1",
      location: "Holy Life, Rangpur",
      isFeatured: true,
      displayOrder: 10,
    },
    {
      code: "DOC-0002",
      slug: "dr-nusrat-jahan",
      name: "Dr. Nusrat Jahan",
      email: null,
      phone: null,
      userId: null,
      departmentCode: "NUTRITION",
      designation: "Clinical Nutrition Consultant",
      specialization: "Nutrition, PCOS & Weight Management",
      qualifications: "MBBS · Certificate in Clinical Nutrition",
      experienceYears: 8,
      bio: "Personalized nutrition assessment and follow-up planning for metabolic health, PCOS, and practical weight management.",
      consultationFee: new Prisma.Decimal(800),
      followUpFee: new Prisma.Decimal(600),
      roomLabel: "Consultation Room 2",
      location: "Holy Life, Rangpur",
      isFeatured: true,
      displayOrder: 20,
    },
    {
      code: "DOC-0003",
      slug: "dr-farhan-kabir",
      name: "Dr. Farhan Kabir",
      email: null,
      phone: null,
      userId: null,
      departmentCode: "FITNESS_REHAB",
      designation: "Rehabilitation & Fitness Consultant",
      specialization: "Movement, Fitness Assessment & Rehabilitation",
      qualifications: "MBBS · Sports & Exercise Medicine Training",
      experienceYears: 7,
      bio: "Clinical fitness assessment, safe exercise planning, mobility support, and rehabilitation-oriented consultation.",
      consultationFee: new Prisma.Decimal(800),
      followUpFee: new Prisma.Decimal(600),
      roomLabel: "Assessment Room",
      location: "Holy Life, Rangpur",
      isFeatured: false,
      displayOrder: 30,
    },
  ];

  for (const item of doctorSeeds) {
    const departmentId = departmentByCode.get(item.departmentCode);
    if (!departmentId) throw new Error(`Missing medical department: ${item.departmentCode}`);
    const { departmentCode: _departmentCode, ...doctorData } = item;
    void _departmentCode;
    const doctor = await prisma.doctorProfile.upsert({
      where: { code: item.code },
      update: {
        ...doctorData,
        departmentId,
        status: "ACTIVE",
      },
      create: {
        ...doctorData,
        departmentId,
        status: "ACTIVE",
      },
      select: { id: true },
    });

    for (const weekday of [0, 1, 2, 3, 4, 6]) {
      await prisma.doctorSchedule.upsert({
        where: {
          doctorId_weekday_startTime_endTime: {
            doctorId: doctor.id,
            weekday,
            startTime: weekday === 5 ? "15:00" : "09:00",
            endTime: weekday === 5 ? "19:00" : "14:00",
          },
        },
        update: {
          slotMinutes: 30,
          maxPatients: 1,
          breakStart: weekday === 5 ? null : "11:30",
          breakEnd: weekday === 5 ? null : "12:00",
          isActive: true,
        },
        create: {
          doctorId: doctor.id,
          weekday,
          startTime: weekday === 5 ? "15:00" : "09:00",
          endTime: weekday === 5 ? "19:00" : "14:00",
          slotMinutes: 30,
          maxPatients: 1,
          breakStart: weekday === 5 ? null : "11:30",
          breakEnd: weekday === 5 ? null : "12:00",
          isActive: true,
        },
      });
    }
  }

  const initialMemberEmail = process.env.INITIAL_MEMBER_EMAIL
    ? normalizeEmail(process.env.INITIAL_MEMBER_EMAIL)
    : null;
  if (initialMemberEmail) {
    const member = await prisma.user.findUnique({
      where: { email: initialMemberEmail },
      select: { id: true, name: true, phone: true, email: true },
    });
    if (member?.phone) {
      await prisma.patientProfile.upsert({
        where: { userId: member.id },
        update: {
          name: member.name,
          phone: member.phone,
          email: member.email,
          status: "ACTIVE",
        },
        create: {
          userId: member.id,
          patientCode: `HLP-${member.id.slice(-8).toUpperCase()}`,
          name: member.name,
          phone: member.phone,
          email: member.email,
          status: "ACTIVE",
        },
      });
    }
  }

  await prisma.systemSetting.upsert({
    where: { key: "phase5.appointments.settings" },
    update: {},
    create: {
      key: "phase5.appointments.settings",
      value: {
        bookingWindowDays: 90,
        allowSameDayBooking: true,
        defaultSlotMinutes: 30,
        cancellationHours: 12,
        timezone: "Asia/Dhaka",
      },
    },
  });

  await prisma.systemSetting.upsert({
    where: { key: "phase5.healthcare.seed-version" },
    update: { value: { version: 1, checkedAt: new Date().toISOString() } },
    create: { key: "phase5.healthcare.seed-version", value: { version: 1, appliedAt: new Date().toISOString() } },
  });
}



async function seedPhase6Commerce(): Promise<void> {
  const categories = [
    { name: "Nutrition & supplements", slug: "nutrition-supplements", description: "Nutrition and wellness support products.", displayOrder: 10 },
    { name: "Healthy foods", slug: "healthy-foods", description: "Practical healthier food choices.", displayOrder: 20 },
    { name: "Fitness & recovery", slug: "fitness-recovery", description: "Movement, recovery and fitness essentials.", displayOrder: 30 },
  ];
  const categoryIds = new Map<string, string>();
  for (const item of categories) {
    const category = await prisma.productCategory.upsert({
      where: { slug: item.slug },
      update: { name: item.name, description: item.description, displayOrder: item.displayOrder, isActive: true },
      create: { ...item, isActive: true },
      select: { id: true },
    });
    categoryIds.set(item.slug, category.id);
  }

  const brand = await prisma.productBrand.upsert({
    where: { slug: "holy-life" },
    update: { name: "Holy Life", description: "Holy Life selected wellness products.", isActive: true },
    create: { name: "Holy Life", slug: "holy-life", description: "Holy Life selected wellness products.", isActive: true },
    select: { id: true },
  });

  const products = [
    {
      slug: "daily-wellness-starter-pack", name: "Daily Wellness Starter Pack", category: "nutrition-supplements",
      shortDescription: "A simple daily wellness bundle selected for consistent routines.",
      description: "A practical Holy Life starter bundle for customers building a consistent daily wellness routine.",
      sku: "HL-WELLNESS-001", variantName: "Standard pack", price: 1490, compareAtPrice: 1690, stock: 40,
      imageUrl: "/commerce/wellness-pack.svg", featured: true, order: 10,
    },
    {
      slug: "healthy-breakfast-box", name: "Healthy Breakfast Box", category: "healthy-foods",
      shortDescription: "Balanced pantry essentials for convenient healthier breakfasts.",
      description: "A curated collection of breakfast staples designed for convenience and portion-aware meal planning.",
      sku: "HL-FOOD-001", variantName: "7-day box", price: 1190, compareAtPrice: null, stock: 30,
      imageUrl: "/commerce/breakfast-box.svg", featured: true, order: 20,
    },
    {
      slug: "recovery-resistance-band", name: "Recovery Resistance Band", category: "fitness-recovery",
      shortDescription: "Portable resistance support for guided movement and recovery routines.",
      description: "A compact resistance band suitable for coach-guided mobility, fitness and rehabilitation routines.",
      sku: "HL-FIT-001", variantName: "Medium resistance", price: 650, compareAtPrice: 750, stock: 55,
      imageUrl: "/commerce/resistance-band.svg", featured: false, order: 30,
    },
  ];

  for (const item of products) {
    const categoryId = categoryIds.get(item.category);
    if (!categoryId) throw new Error(`Missing product category: ${item.category}`);
    const existing = await prisma.product.findUnique({ where: { slug: item.slug }, select: { id: true } });
    const product = existing
      ? await prisma.product.update({ where: { id: existing.id }, data: { name: item.name, categoryId, brandId: brand.id, shortDescription: item.shortDescription, description: item.description, status: "ACTIVE", isFeatured: item.featured, displayOrder: item.order } })
      : await prisma.product.create({ data: { name: item.name, slug: item.slug, categoryId, brandId: brand.id, shortDescription: item.shortDescription, description: item.description, status: "ACTIVE", isFeatured: item.featured, displayOrder: item.order } });

    const existingVariant = await prisma.productVariant.findUnique({ where: { sku: item.sku }, select: { id: true } });
    const variant = existingVariant
      ? await prisma.productVariant.update({ where: { id: existingVariant.id }, data: { productId: product.id, name: item.variantName, price: new Prisma.Decimal(item.price), compareAtPrice: item.compareAtPrice ? new Prisma.Decimal(item.compareAtPrice) : null, isDefault: true, isActive: true } })
      : await prisma.productVariant.create({ data: { productId: product.id, sku: item.sku, name: item.variantName, price: new Prisma.Decimal(item.price), compareAtPrice: item.compareAtPrice ? new Prisma.Decimal(item.compareAtPrice) : null, stockOnHand: item.stock, lowStockAt: 5, isDefault: true, isActive: true } });
    if (!existingVariant && item.stock > 0) {
      await prisma.stockMovement.create({ data: { variantId: variant.id, type: "OPENING", quantity: item.stock, balanceAfter: item.stock, note: "Phase 6 demo opening stock" } });
    }
    const existingImage = await prisma.productImage.findFirst({ where: { productId: product.id, isPrimary: true }, select: { id: true } });
    if (existingImage) await prisma.productImage.update({ where: { id: existingImage.id }, data: { url: item.imageUrl, altText: item.name, position: 0 } });
    else await prisma.productImage.create({ data: { productId: product.id, url: item.imageUrl, altText: item.name, isPrimary: true, position: 0 } });
  }

  const shippingMethods = [
    { code: "DHAKA_STANDARD", name: "Dhaka standard delivery", fee: 80, freeAbove: 3000, estimatedDays: "1-2 business days", displayOrder: 10 },
    { code: "BANGLADESH_STANDARD", name: "Outside Dhaka delivery", fee: 150, freeAbove: 5000, estimatedDays: "2-4 business days", displayOrder: 20 },
  ];
  for (const item of shippingMethods) {
    await prisma.shippingMethod.upsert({ where: { code: item.code }, update: { ...item, fee: new Prisma.Decimal(item.fee), freeAbove: new Prisma.Decimal(item.freeAbove), isActive: true }, create: { ...item, fee: new Prisma.Decimal(item.fee), freeAbove: new Prisma.Decimal(item.freeAbove), isActive: true } });
  }
  await prisma.coupon.upsert({
    where: { code: "WELCOME10" },
    update: { name: "Welcome 10%", type: "PERCENTAGE", value: new Prisma.Decimal(10), maximumDiscount: new Prisma.Decimal(500), minimumSubtotal: new Prisma.Decimal(1000), perUserLimit: 1, isActive: true },
    create: { code: "WELCOME10", name: "Welcome 10%", type: "PERCENTAGE", value: new Prisma.Decimal(10), maximumDiscount: new Prisma.Decimal(500), minimumSubtotal: new Prisma.Decimal(1000), perUserLimit: 1, isActive: true },
  });
  await prisma.systemSetting.upsert({
    where: { key: "phase6.commerce.seed-version" },
    update: { value: { version: 1, checkedAt: new Date().toISOString() } },
    create: { key: "phase6.commerce.seed-version", value: { version: 1, appliedAt: new Date().toISOString(), currency: "BDT", paymentMethods: ["CASH_ON_DELIVERY", "MANUAL_PAYMENT"] } },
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


async function seedPhase7Learning(): Promise<void> {
  const category = await prisma.courseCategory.upsert({
    where: { slug: "healthy-living" },
    update: { name: "Healthy Living", description: "Practical wellness and lifestyle learning.", isActive: true },
    create: { name: "Healthy Living", slug: "healthy-living", description: "Practical wellness and lifestyle learning.", displayOrder: 10 },
  });

  const instructor = await prisma.instructorProfile.upsert({
    where: { slug: "holy-life-academy" },
    update: { name: "Holy Life Academy", title: "Health education team", isActive: true },
    create: { name: "Holy Life Academy", slug: "holy-life-academy", title: "Health education team", bio: "A multidisciplinary learning team focused on practical and accessible health education.", expertise: ["Wellness", "Nutrition", "Healthy habits"] },
  });

  const course = await prisma.course.upsert({
    where: { slug: "healthy-habits-foundation" },
    update: { categoryId: category.id, instructorId: instructor.id, status: "PUBLISHED", publishedAt: new Date() },
    create: {
      categoryId: category.id,
      instructorId: instructor.id,
      title: "Healthy Habits Foundation",
      slug: "healthy-habits-foundation",
      shortDescription: "Build a realistic daily routine for sleep, food, movement and stress management.",
      description: "A beginner-friendly course with short lessons, practical actions and measurable progress.",
      learningOutcomes: ["Create a sustainable daily health routine", "Understand the basics of balanced meals", "Improve sleep and recovery habits"],
      requirements: ["No prior health education required", "A willingness to track simple daily habits"],
      level: "BEGINNER",
      status: "PUBLISHED",
      language: "Bangla",
      price: 0,
      isFeatured: true,
      certificateEnabled: true,
      estimatedMinutes: 75,
      publishedAt: new Date(),
      displayOrder: 10,
    },
  });

  const moduleOne = await prisma.courseModule.upsert({
    where: { courseId_position: { courseId: course.id, position: 1 } },
    update: { title: "Start with the basics", isPublished: true },
    create: { courseId: course.id, title: "Start with the basics", description: "Understand the foundation before changing your routine.", position: 1 },
  });

  await prisma.courseLesson.upsert({
    where: { moduleId_slug: { moduleId: moduleOne.id, slug: "your-health-baseline" } },
    update: { title: "Your health baseline", isPublished: true },
    create: { moduleId: moduleOne.id, title: "Your health baseline", slug: "your-health-baseline", type: "ARTICLE", summary: "Create a simple snapshot of your current habits.", content: "Before changing your routine, observe it for three days. Record sleep, water, meals, movement and stress without judging yourself.\nUse the notes to choose one small improvement for the next week.", durationMinutes: 15, position: 1, isPreview: true },
  });

  await prisma.courseLesson.upsert({
    where: { moduleId_slug: { moduleId: moduleOne.id, slug: "the-four-daily-pillars" } },
    update: { title: "The four daily pillars", isPublished: true },
    create: { moduleId: moduleOne.id, title: "The four daily pillars", slug: "the-four-daily-pillars", type: "VIDEO", summary: "Sleep, food, movement and recovery work together.", content: "Focus on consistency instead of perfection. A realistic routine repeated most days is more useful than an extreme plan followed briefly.", durationMinutes: 20, position: 2 },
  });

  const moduleTwo = await prisma.courseModule.upsert({
    where: { courseId_position: { courseId: course.id, position: 2 } },
    update: { title: "Build your weekly plan", isPublished: true },
    create: { courseId: course.id, title: "Build your weekly plan", description: "Turn the foundation into a repeatable plan.", position: 2 },
  });

  await prisma.courseLesson.upsert({
    where: { moduleId_slug: { moduleId: moduleTwo.id, slug: "design-a-seven-day-plan" } },
    update: { title: "Design a seven-day plan", isPublished: true },
    create: { moduleId: moduleTwo.id, title: "Design a seven-day plan", slug: "design-a-seven-day-plan", type: "ARTICLE", summary: "Choose simple actions that fit your schedule.", content: "Select one action for sleep, one for meals and one for movement. Make each action small enough to complete on a busy day.", durationMinutes: 20, position: 1 },
  });

  await prisma.systemSetting.upsert({
    where: { key: "phase7.learning.seed-version" },
    update: { value: { version: 1, appliedAt: new Date().toISOString() } },
    create: { key: "phase7.learning.seed-version", value: { version: 1, appliedAt: new Date().toISOString() } },
  });
}

async function seedPhase8Dashboard(): Promise<void> {
  await prisma.systemSetting.upsert({
    where: { key: "phase8.dashboard.seed-version" },
    update: { value: { version: 1, appliedAt: new Date().toISOString() } },
    create: {
      key: "phase8.dashboard.seed-version",
      value: {
        version: 1,
        appliedAt: new Date().toISOString(),
        features: ["notifications", "saved-items", "unified-activity", "address-book"],
      },
    },
  });

  const memberEmailRaw = process.env.INITIAL_MEMBER_EMAIL;
  if (!memberEmailRaw) return;

  const member = await prisma.user.findUnique({
    where: { email: normalizeEmail(memberEmailRaw) },
    select: { id: true },
  });
  if (!member) return;

  await prisma.dashboardNotification.upsert({
    where: {
      userId_dedupeKey: {
        userId: member.id,
        dedupeKey: "phase8:welcome",
      },
    },
    update: {
      kind: "INFO",
      department: "SYSTEM",
      title: "Your unified dashboard is ready",
      message: "Appointments, orders, courses, payments, and saved items now share one workspace.",
      href: "/dashboard",
    },
    create: {
      userId: member.id,
      dedupeKey: "phase8:welcome",
      kind: "INFO",
      department: "SYSTEM",
      title: "Your unified dashboard is ready",
      message: "Appointments, orders, courses, payments, and saved items now share one workspace.",
      href: "/dashboard",
    },
  });
}

async function seedPhase9Finance(): Promise<void> {
  const phase9PermissionKeys = [
    "system.finance.payment.view",
    "system.finance.payment.record",
    "system.finance.payment.verify",
    "system.finance.payment.refund",
    "system.reports.financial-report.view",
    "system.reports.financial-report.export",
    "system.notifications.notification.manage",
  ];

  const masterAdmin = await prisma.role.findUnique({
    where: { code: "MASTER_ADMIN" },
    select: { id: true },
  });

  if (masterAdmin) {
    const permissions = await prisma.permission.findMany({
      where: { key: { in: phase9PermissionKeys } },
      select: { id: true },
    });

    for (const permission of permissions) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: masterAdmin.id,
            permissionId: permission.id,
          },
        },
        update: { allowed: true },
        create: {
          roleId: masterAdmin.id,
          permissionId: permission.id,
          allowed: true,
        },
      });
    }
  }

  await prisma.systemSetting.upsert({
    where: { key: "phase9.finance.seed-version" },
    update: {
      value: {
        version: 1,
        mode: "LOCAL_MANUAL_ONLY",
        appliedAt: new Date().toISOString(),
        externalPaymentGateway: false,
        externalEmail: false,
        externalSms: false,
        externalPush: false,
      },
    },
    create: {
      key: "phase9.finance.seed-version",
      value: {
        version: 1,
        mode: "LOCAL_MANUAL_ONLY",
        appliedAt: new Date().toISOString(),
        externalPaymentGateway: false,
        externalEmail: false,
        externalSms: false,
        externalPush: false,
      },
    },
  });
}

async function seedPhase10Messaging(): Promise<void> {
  const phase10PermissionKeys = [
    "system.messaging.template.view",
    "system.messaging.template.manage",
    "system.messaging.campaign.view",
    "system.messaging.campaign.send",
    "system.messaging.campaign.cancel",
    "system.messaging.delivery.view",
    "system.messaging.delivery.retry",
  ];

  const masterAdmin = await prisma.role.findUnique({
    where: { code: "MASTER_ADMIN" },
    select: { id: true },
  });
  if (masterAdmin) {
    const permissions = await prisma.permission.findMany({
      where: { key: { in: phase10PermissionKeys } },
      select: { id: true },
    });
    for (const permission of permissions) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: masterAdmin.id, permissionId: permission.id } },
        update: { allowed: true },
        create: { roleId: masterAdmin.id, permissionId: permission.id, allowed: true },
      });
    }
  }

  await prisma.systemSetting.upsert({
    where: { key: "phase10.messaging.seed-version" },
    update: {
      value: {
        version: 1,
        architecture: "DB_OUTBOX_SIGNED_WEBHOOK",
        providerNeutral: true,
        externalMessagingDefault: "DISABLED",
        marketingRequiresOptIn: true,
        appliedAt: new Date().toISOString(),
      },
    },
    create: {
      key: "phase10.messaging.seed-version",
      value: {
        version: 1,
        architecture: "DB_OUTBOX_SIGNED_WEBHOOK",
        providerNeutral: true,
        externalMessagingDefault: "DISABLED",
        marketingRequiresOptIn: true,
        appliedAt: new Date().toISOString(),
      },
    },
  });
}

async function main(): Promise<void> {
  await seedPermissionsAndRoles();
  await seedNavigation();
  await seedSiteConfiguration();
  await seedPhase4WebsiteCms();
  await seedAuthUsers();
  await seedPhase5Healthcare();
  await seedPhase6Commerce();
  await seedPhase7Learning();
  await seedPhase8Dashboard();
  await seedPhase9Finance();
  await seedPhase10Messaging();
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
