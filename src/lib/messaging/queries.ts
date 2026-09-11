import { db } from "@/lib/db";

function percent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

export async function messagingAdminSnapshot(input: {
  includeTemplates: boolean;
  includeDeliveries: boolean;
}) {
  const templates = input.includeTemplates
    ? await db.messagingTemplate.findMany({ orderBy: { updatedAt: "desc" }, take: 30 })
    : [];
  const campaigns = await db.messagingCampaign.findMany({
    include: { template: { select: { code: true, name: true } } },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  const deliveries = input.includeDeliveries
    ? await db.messagingDelivery.findMany({
        include: { user: { select: { name: true } }, campaign: { select: { code: true, name: true } } },
        orderBy: { createdAt: "desc" },
        take: 80,
      })
    : [];
  const queued = input.includeDeliveries ? await db.messagingDelivery.count({ where: { status: "QUEUED" } }) : 0;
  const failed = input.includeDeliveries ? await db.messagingDelivery.count({ where: { status: "FAILED" } }) : 0;

  const analyticsSince = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [statusRows, channelRows, automationRows] = input.includeDeliveries
    ? await Promise.all([
        db.messagingDelivery.groupBy({
          by: ["status"],
          where: { createdAt: { gte: analyticsSince } },
          _count: { _all: true },
        }),
        db.messagingDelivery.groupBy({
          by: ["channel", "status"],
          where: { createdAt: { gte: analyticsSince } },
          _count: { _all: true },
        }),
        db.messagingDelivery.groupBy({
          by: ["automationKind", "status"],
          where: { createdAt: { gte: analyticsSince }, automationKind: { not: null } },
          _count: { _all: true },
        }),
      ])
    : [[], [], []];

  const statusCounts = new Map(statusRows.map((row) => [row.status, row._count._all]));
  const total = [...statusCounts.values()].reduce((sum, count) => sum + count, 0);
  const delivered = statusCounts.get("DELIVERED") ?? 0;
  const sent = statusCounts.get("SENT") ?? 0;
  const analyticsFailed = statusCounts.get("FAILED") ?? 0;
  const terminal = delivered + sent + analyticsFailed + (statusCounts.get("CANCELED") ?? 0);

  const channelMap = new Map<string, { channel: string; total: number; delivered: number; sent: number; failed: number }>();
  for (const row of channelRows) {
    const current = channelMap.get(row.channel) ?? { channel: row.channel, total: 0, delivered: 0, sent: 0, failed: 0 };
    current.total += row._count._all;
    if (row.status === "DELIVERED") current.delivered += row._count._all;
    if (row.status === "SENT") current.sent += row._count._all;
    if (row.status === "FAILED") current.failed += row._count._all;
    channelMap.set(row.channel, current);
  }

  const automationMap = new Map<string, { automationKind: string; total: number; delivered: number; sent: number; failed: number }>();
  for (const row of automationRows) {
    if (!row.automationKind) continue;
    const current = automationMap.get(row.automationKind) ?? { automationKind: row.automationKind, total: 0, delivered: 0, sent: 0, failed: 0 };
    current.total += row._count._all;
    if (row.status === "DELIVERED") current.delivered += row._count._all;
    if (row.status === "SENT") current.sent += row._count._all;
    if (row.status === "FAILED") current.failed += row._count._all;
    automationMap.set(row.automationKind, current);
  }

  const channels = [...channelMap.values()]
    .map((item) => ({ ...item, deliveryRate: percent(item.delivered, item.delivered + item.sent + item.failed) }))
    .sort((a, b) => b.total - a.total);
  const automations = [...automationMap.values()]
    .map((item) => ({ ...item, deliveryRate: percent(item.delivered, item.delivered + item.sent + item.failed) }))
    .sort((a, b) => b.total - a.total);

  return {
    templates,
    campaigns,
    deliveries,
    queued,
    failed,
    analytics: {
      periodDays: 30,
      total,
      delivered,
      sent,
      failed: analyticsFailed,
      automated: automations.reduce((sum, item) => sum + item.total, 0),
      deliveryRate: percent(delivered, terminal),
      channels,
      automations,
    },
  };
}
