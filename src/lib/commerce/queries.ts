import { Prisma } from "@/generated/prisma/client";
import { CACHE_TAGS, cachedQuery } from "@/lib/cache/runtime-cache";
import { computePaginationMeta, type PaginationMeta } from "@/lib/commerce/pagination";
import { availableStock } from "@/lib/commerce/stock";
import type { CommerceOrderState } from "@/lib/commerce/status";
import { normalizeOrderCode, orderCredentialMatches } from "@/lib/commerce/tracking";
import { db } from "@/lib/db";

export const STORE_PRODUCTS_PAGE_SIZE = 12;
export const ADMIN_PRODUCTS_PAGE_SIZE = 20;

export type StoreSortOption = "featured" | "price-asc" | "price-desc" | "rating";
export type StoreStockFilter = "all" | "in-stock";

const STORE_PRODUCT_INCLUDE = {
  category: true,
  brand: true,
  images: { orderBy: [{ isPrimary: "desc" as const }, { position: "asc" as const }], take: 1 },
  variants: {
    where: { isActive: true },
    orderBy: [{ isDefault: "desc" as const }, { price: "asc" as const }],
  },
  reviews: { where: { status: "PUBLISHED" as const }, select: { rating: true } },
} satisfies Prisma.ProductInclude;

const ADMIN_PRODUCT_INCLUDE = {
  category: true,
  brand: true,
  images: { orderBy: [{ isPrimary: "desc" as const }, { position: "asc" as const }], take: 1 },
  variants: { orderBy: [{ isDefault: "desc" as const }, { price: "asc" as const }] },
} satisfies Prisma.ProductInclude;

function buildStoreProductWhere(input: {
  category?: string | null;
  q?: string | null;
  featured?: boolean;
}): Prisma.ProductWhereInput {
  return {
    status: "ACTIVE",
    category: { isActive: true, ...(input.category ? { slug: input.category } : {}) },
    ...(input.featured ? { isFeatured: true } : {}),
    ...(input.q
      ? {
          OR: [
            { name: { contains: input.q, mode: "insensitive" } },
            { nameBn: { contains: input.q, mode: "insensitive" } },
            { shortDescription: { contains: input.q, mode: "insensitive" } },
            { shortDescriptionBn: { contains: input.q, mode: "insensitive" } },
            { variants: { some: { sku: { contains: input.q, mode: "insensitive" }, isActive: true } } },
          ],
        }
      : {}),
  };
}

export async function listStoreProducts(
  input: { category?: string | null; q?: string | null; featured?: boolean } = {},
) {
  const loader = () =>
    db.product.findMany({
      where: buildStoreProductWhere(input),
      include: STORE_PRODUCT_INCLUDE,
      orderBy: [{ isFeatured: "desc" }, { displayOrder: "asc" }, { name: "asc" }],
    });

  if (input.q?.trim()) return loader();
  return cachedQuery(
    `commerce:products:${input.category ?? "all"}:${input.featured ? "featured" : "all"}`,
    { ttlMs: 45_000, tags: [CACHE_TAGS.commerceCatalog] },
    loader,
  );
}

export async function listStoreProductsPaginated(
  input: {
    category?: string | null;
    q?: string | null;
    sort?: StoreSortOption;
    stock?: StoreStockFilter;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<
  PaginationMeta & {
    items: Awaited<ReturnType<typeof listStoreProducts>>;
    inStockCount: number;
  }
> {
  const run = () => listStoreProductsPaginatedUncached(input);
  if (input.q?.trim()) return run();
  const sort: StoreSortOption = input.sort ?? "featured";
  const stockFilter: StoreStockFilter = input.stock ?? "all";
  const page = input.page ?? 1;
  const pageSize = input.pageSize ?? STORE_PRODUCTS_PAGE_SIZE;
  return cachedQuery(
    `commerce:products-page:${input.category ?? "all"}:${sort}:${stockFilter}:${page}:${pageSize}`,
    { ttlMs: 30_000, tags: [CACHE_TAGS.commerceCatalog] },
    run,
  );
}

async function listStoreProductsPaginatedUncached(
  input: {
    category?: string | null;
    q?: string | null;
    sort?: StoreSortOption;
    stock?: StoreStockFilter;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<
  PaginationMeta & {
    items: Awaited<ReturnType<typeof listStoreProducts>>;
    inStockCount: number;
  }
> {
  const sort: StoreSortOption = input.sort ?? "featured";
  const stockFilter: StoreStockFilter = input.stock ?? "all";
  const page = input.page ?? 1;
  const pageSize = input.pageSize ?? STORE_PRODUCTS_PAGE_SIZE;
  const where = buildStoreProductWhere(input);

  if (sort === "featured" && stockFilter === "all") {
    const [totalItems, stockRows] = await Promise.all([
      db.product.count({ where }),
      db.product.findMany({
        where,
        select: {
          variants: {
            where: { isActive: true },
            select: { stockOnHand: true, reservedStock: true },
          },
        },
      }),
    ]);

    const inStockCount = stockRows.filter((row) =>
      row.variants.some((v) => availableStock(v.stockOnHand, v.reservedStock) > 0),
    ).length;

    const meta = computePaginationMeta({ totalItems, page, pageSize });
    const items = await db.product.findMany({
      where,
      include: STORE_PRODUCT_INCLUDE,
      orderBy: [{ isFeatured: "desc" }, { displayOrder: "asc" }, { name: "asc" }],
      skip: meta.skip,
      take: meta.pageSize,
    });

    return { items, inStockCount, ...meta };
  }

  const lightweightRows = await db.product.findMany({
    where,
    select: {
      id: true,
      isFeatured: true,
      displayOrder: true,
      name: true,
      variants: {
        where: { isActive: true },
        select: { price: true, stockOnHand: true, reservedStock: true },
        orderBy: [{ isDefault: "desc" }, { price: "asc" }],
      },
      reviews: { where: { status: "PUBLISHED" }, select: { rating: true } },
    },
    orderBy: [{ isFeatured: "desc" }, { displayOrder: "asc" }, { name: "asc" }],
  });

  const hasStock = (row: (typeof lightweightRows)[number]) =>
    row.variants.some((v) => availableStock(v.stockOnHand, v.reservedStock) > 0);
  const primaryPrice = (row: (typeof lightweightRows)[number]) =>
    row.variants[0]?.price ? Number(row.variants[0].price.toString()) : 0;
  const averageRating = (row: (typeof lightweightRows)[number]) =>
    row.reviews.length
      ? row.reviews.reduce((sum, rev) => sum + rev.rating, 0) / row.reviews.length
      : 0;

  const inStockCount = lightweightRows.filter(hasStock).length;
  const filtered = stockFilter === "in-stock" ? lightweightRows.filter(hasStock) : lightweightRows;
  const ordered = [...filtered].sort((a, b) => {
    if (sort === "price-asc") return primaryPrice(a) - primaryPrice(b);
    if (sort === "price-desc") return primaryPrice(b) - primaryPrice(a);
    if (sort === "rating") return averageRating(b) - averageRating(a);
    return 0;
  });

  const meta = computePaginationMeta({ totalItems: ordered.length, page, pageSize });
  const pageIds = ordered.slice(meta.skip, meta.skip + meta.pageSize).map((row) => row.id);
  const unsortedItems = pageIds.length
    ? await db.product.findMany({
        where: { id: { in: pageIds } },
        include: STORE_PRODUCT_INCLUDE,
      })
    : [];
  const itemById = new Map(unsortedItems.map((item) => [item.id, item]));
  const items = pageIds.flatMap((id) => {
    const found = itemById.get(id);
    return found ? [found] : [];
  });

  return { items, inStockCount, ...meta };
}

export async function listAdminProductsPaginated(
  input: {
    q?: string;
    status?: string;
    categoryId?: string;
    brandId?: string;
    stock?: string;
    page?: number;
    pageSize?: number;
  } = {},
) {
  const q = (input.q ?? "").trim().slice(0, 120);
  const selectedStatus = ["ACTIVE", "DRAFT"].includes(input.status ?? "") ? input.status : "";
  const selectedStock = ["IN", "LOW", "OUT"].includes(input.stock ?? "") ? input.stock : "";
  const page = input.page ?? 1;
  const pageSize = input.pageSize ?? ADMIN_PRODUCTS_PAGE_SIZE;

  const where: Prisma.ProductWhereInput = {
    status: selectedStatus ? (selectedStatus as "ACTIVE" | "DRAFT") : { not: "ARCHIVED" },
    ...(input.categoryId ? { categoryId: input.categoryId } : {}),
    ...(input.brandId === "NONE"
      ? { brandId: null }
      : input.brandId
        ? { brandId: input.brandId }
        : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { nameBn: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } },
            { category: { name: { contains: q, mode: "insensitive" } } },
            { brand: { name: { contains: q, mode: "insensitive" } } },
            { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  if (!selectedStock) {
    const totalItems = await db.product.count({ where });
    const meta = computePaginationMeta({ totalItems, page, pageSize });
    const items = await db.product.findMany({
      where,
      include: ADMIN_PRODUCT_INCLUDE,
      orderBy: { updatedAt: "desc" },
      skip: meta.skip,
      take: meta.pageSize,
    });
    return { items, ...meta };
  }

  const stockRows = await db.product.findMany({
    where,
    select: {
      id: true,
      variants: { select: { stockOnHand: true, lowStockAt: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const matchingIds = stockRows
    .filter((product) => {
      const totalStock = product.variants.reduce((sum, item) => sum + item.stockOnHand, 0);
      const low = product.variants.some(
        (item) => item.stockOnHand > 0 && item.stockOnHand <= item.lowStockAt,
      );
      if (selectedStock === "OUT") return totalStock <= 0;
      if (selectedStock === "IN") return totalStock > 0;
      if (selectedStock === "LOW") return low;
      return true;
    })
    .map((product) => product.id);

  const meta = computePaginationMeta({ totalItems: matchingIds.length, page, pageSize });
  const pageIds = matchingIds.slice(meta.skip, meta.skip + meta.pageSize);
  const unsortedItems = pageIds.length
    ? await db.product.findMany({
        where: { id: { in: pageIds } },
        include: ADMIN_PRODUCT_INCLUDE,
      })
    : [];
  const itemById = new Map(unsortedItems.map((item) => [item.id, item]));
  const items = pageIds.flatMap((id) => {
    const found = itemById.get(id);
    return found ? [found] : [];
  });

  return { items, ...meta };
}

export async function getStoreProduct(slug: string) {
  return cachedQuery(
    `commerce:product:${slug}`,
    { ttlMs: 45_000, tags: [CACHE_TAGS.commerceCatalog] },
    () =>
      db.product.findFirst({
        where: { slug, status: "ACTIVE", category: { isActive: true } },
        include: {
          category: true,
          brand: true,
          images: { orderBy: [{ isPrimary: "desc" }, { position: "asc" }] },
          variants: { where: { isActive: true }, orderBy: [{ isDefault: "desc" }, { price: "asc" }] },
          reviews: { where: { status: "PUBLISHED" }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 20 },
        },
      }),
  );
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

export type TrackedOrderSummary = {
  id: string;
  code: string;
  status: CommerceOrderState;
  paymentStatus: string;
  paymentMethod: string;
  grandTotal: string;
  currency: string;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  estimatedDeliveryAt: string | null;
  shippingMethod: {
    name: string;
    nameBn: string | null;
    estimatedDays: string | null;
  } | null;
  destinationSummary: string | null;
  customerName: string;
  customerPhone: string | null;
  items: Array<{
    id: string;
    productName: string;
    variantName: string;
    sku: string;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
    productSlug: string | null;
    imageUrl: string | null;
    imageAlt: string | null;
  }>;
  statusHistory: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }>;
};

export type OrderTrackingLookupResult =
  | { ok: true; isOwner: boolean; order: TrackedOrderSummary }
  | { ok: false; reason: "invalid_code" | "phone_required" | "not_found" };

function buildTrackingDestinationSummary(
  value: unknown,
  includeStreet: boolean,
): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const keys = includeStreet
    ? (["addressLine1", "area", "city", "district", "postalCode"] as const)
    : (["area", "city", "district"] as const);
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const key of keys) {
    const raw = record[key];
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const norm = trimmed.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    parts.push(trimmed);
  }
  return parts.length > 0 ? parts.join(", ") : null;
}

export async function lookupOrderTracking(input: {
  code: string;
  phone?: string | null;
  authenticatedUserId?: string | null;
}): Promise<OrderTrackingLookupResult> {
  const normalizedCode = normalizeOrderCode(input.code);
  if (!normalizedCode || normalizedCode.length < 4) {
    return { ok: false, reason: "invalid_code" };
  }

  const order = await db.commerceOrder.findUnique({
    where: { code: normalizedCode },
    include: {
      shippingMethod: { select: { name: true, nameBn: true, estimatedDays: true } },
      items: {
        include: {
          product: {
            select: {
              slug: true,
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
      statusHistory: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          note: true,
          createdAt: true,
        },
      },
    },
  });

  if (!order) {
    return { ok: false, reason: "not_found" };
  }

  const isOwner = Boolean(input.authenticatedUserId && order.userId === input.authenticatedUserId);
  if (!isOwner) {
    if (!input.phone?.trim()) {
      return { ok: false, reason: "phone_required" };
    }
    if (!orderCredentialMatches(order, input.phone)) {
      return { ok: false, reason: "not_found" };
    }
  }

  const maskedName = isOwner
    ? order.customerName
    : `${order.customerName.trim().split(/\s+/)[0] ?? "Customer"}`;

  return {
    ok: true,
    isOwner,
    order: {
      id: order.id,
      code: order.code,
      status: order.status as CommerceOrderState,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      grandTotal: order.grandTotal.toString(),
      currency: order.currency,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      confirmedAt: order.confirmedAt ? order.confirmedAt.toISOString() : null,
      shippedAt: order.shippedAt ? order.shippedAt.toISOString() : null,
      deliveredAt: order.deliveredAt ? order.deliveredAt.toISOString() : null,
      cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
      cancellationReason: order.cancellationReason,
      courierName: order.courierName,
      trackingNumber: order.trackingNumber,
      trackingUrl: order.trackingUrl,
      estimatedDeliveryAt: order.estimatedDeliveryAt
        ? order.estimatedDeliveryAt.toISOString()
        : null,
      shippingMethod: order.shippingMethod,
      destinationSummary: buildTrackingDestinationSummary(order.shippingAddress, isOwner),
      customerName: maskedName,
      customerPhone: isOwner ? order.customerPhone : null,
      items: order.items.map((item) => ({
        id: item.id,
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toString(),
        lineTotal: item.lineTotal.toString(),
        productSlug: item.product?.slug ?? null,
        imageUrl: item.product?.images[0]?.url ?? null,
        imageAlt: item.product?.images[0]?.altText ?? null,
      })),
      statusHistory: order.statusHistory.map((event) => ({
        id: event.id,
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        note: event.note,
        createdAt: event.createdAt.toISOString(),
      })),
    },
  };
}

export async function listRecentUserOrdersForTracking(userId: string) {
  return db.commerceOrder.findMany({
    where: { userId },
    select: {
      id: true,
      code: true,
      status: true,
      paymentStatus: true,
      grandTotal: true,
      currency: true,
      courierName: true,
      trackingNumber: true,
      createdAt: true,
      _count: { select: { items: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 8,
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
