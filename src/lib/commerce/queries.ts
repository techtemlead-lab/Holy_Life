import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

export async function listStoreProducts(input: { category?: string | null; q?: string | null; featured?: boolean } = {}) {
  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",
    category: { isActive: true, ...(input.category ? { slug: input.category } : {}) },
    ...(input.featured ? { isFeatured: true } : {}),
    ...(input.q
      ? { OR: [
          { name: { contains: input.q, mode: "insensitive" } },
          { nameBn: { contains: input.q, mode: "insensitive" } },
          { shortDescription: { contains: input.q, mode: "insensitive" } },
          { shortDescriptionBn: { contains: input.q, mode: "insensitive" } },
          { variants: { some: { sku: { contains: input.q, mode: "insensitive" }, isActive: true } } },
        ] }
      : {}),
  };
  return db.product.findMany({
    where,
    include: {
      category: true,
      brand: true,
      images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }], take: 1 },
      variants: { where: { isActive: true }, orderBy: [{ isDefault: "desc" }, { price: "asc" }] },
      reviews: { where: { status: "PUBLISHED" }, select: { rating: true } },
    },
    orderBy: [{ isFeatured: "desc" }, { displayOrder: "asc" }, { name: "asc" }],
  });
}

export async function getStoreProduct(slug: string) {
  return db.product.findFirst({
    where: { slug, status: "ACTIVE", category: { isActive: true } },
    include: {
      category: true,
      brand: true,
      images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }] },
      variants: { where: { isActive: true }, orderBy: [{ isDefault: "desc" }, { price: "asc" }] },
      reviews: { where: { status: "PUBLISHED" }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
}

export async function getCartQuantity(userId: string): Promise<number> {
  const cart = await db.commerceCart.findUnique({
    where: { userId },
    select: { items: { select: { quantity: true } } },
  });
  return cart?.items.reduce((total, item) => total + item.quantity, 0) ?? 0;
}

export async function getCart(userId: string) {
  return db.commerceCart.findUnique({
    where: { userId },
    include: {
      items: {
        include: { variant: { include: { product: { include: { images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }], take: 1 } } } } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
}

export async function listCustomerOrders(userId: string, mode: "all" | "active" | "history" = "all") {
  const where: Prisma.CommerceOrderWhereInput = { userId };
  if (mode === "active") where.status = { in: ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED"] };
  if (mode === "history") where.status = { in: ["DELIVERED", "CANCELLED", "REFUNDED"] };
  return db.commerceOrder.findMany({
    where,
    include: {
      shippingMethod: { select: { name: true, estimatedDays: true } },
      items: {
        include: {
          product: {
            select: {
              id: true,
              slug: true,
              shortDescription: true,
              category: { select: { name: true } },
              brand: { select: { name: true } },
              images: {
                orderBy: [{ isPrimary: "desc" }, { position: "asc" }],
                take: 1,
                select: { url: true, altText: true },
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getCustomerOrder(userId: string, code: string) {
  return db.commerceOrder.findFirst({
    where: { userId, code },
    include: {
      shippingMethod: { select: { name: true, estimatedDays: true } },
      coupon: { select: { code: true, name: true } },
      items: {
        include: {
          product: {
            select: {
              id: true,
              slug: true,
              name: true,
              shortDescription: true,
              description: true,
              category: { select: { name: true, slug: true } },
              brand: { select: { name: true } },
              images: {
                orderBy: [{ isPrimary: "desc" }, { position: "asc" }],
                take: 2,
                select: { url: true, altText: true },
              },
            },
          },
          variant: {
            select: {
              id: true,
              name: true,
              sku: true,
              weightGrams: true,
              attributes: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      statusHistory: { orderBy: { createdAt: "asc" } },
      refundRequests: { orderBy: { createdAt: "desc" } },
      reviews: {
        where: { userId },
        select: {
          id: true,
          productId: true,
          rating: true,
          title: true,
          status: true,
          createdAt: true,
        },
      },
    },
  });
}

export async function commerceSummary() {
  const [products, activeProducts, stockLevels, pendingOrders, totalOrders, revenue] = await Promise.all([
    db.product.count({ where: { status: { not: "ARCHIVED" } } }),
    db.product.count({ where: { status: "ACTIVE" } }),
    db.productVariant.findMany({ where: { isActive: true }, select: { stockOnHand: true, lowStockAt: true } }),
    db.commerceOrder.count({ where: { status: { in: ["PENDING", "CONFIRMED", "PROCESSING"] } } }),
    db.commerceOrder.count(),
    db.commerceOrder.aggregate({ where: { status: { in: ["DELIVERED", "SHIPPED", "PROCESSING", "CONFIRMED"] } }, _sum: { grandTotal: true } }),
  ]);
  const lowStock = stockLevels.filter((variant) => variant.stockOnHand <= variant.lowStockAt).length;
  return { products, activeProducts, lowStock, pendingOrders, totalOrders, revenue: Number(revenue._sum.grandTotal ?? 0) };
}
