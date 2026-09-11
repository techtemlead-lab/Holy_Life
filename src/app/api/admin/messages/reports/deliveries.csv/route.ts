import { NextResponse } from "next/server";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { csvRows } from "@/lib/finance/csv";
import { maskedTarget } from "@/lib/messaging/validation";

export async function GET(): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.user, "system.messaging.delivery.view")) {
    return NextResponse.json({ success: false, message: "Messaging delivery permission is required." }, { status: 403 });
  }

  const deliveries = await db.messagingDelivery.findMany({
    include: {
      user: { select: { name: true } },
      campaign: { select: { code: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });

  const rows: unknown[][] = [[
    "Created at",
    "Campaign code",
    "Campaign name",
    "Recipient",
    "Target",
    "Channel",
    "Purpose",
    "Automation",
    "Reference type",
    "Reference ID",
    "Status",
    "Attempts",
    "Provider status",
    "Sent at",
    "Delivered at",
    "Failed at",
    "Last error",
  ]];

  for (const delivery of deliveries) {
    rows.push([
      delivery.createdAt.toISOString(),
      delivery.campaign?.code ?? "",
      delivery.campaign?.name ?? "",
      delivery.user?.name ?? "Recipient",
      maskedTarget(delivery.target),
      delivery.channel,
      delivery.purpose,
      delivery.automationKind ?? "MANUAL",
      delivery.referenceType ?? "",
      delivery.referenceId ?? "",
      delivery.status,
      `${delivery.attemptCount}/${delivery.maxAttempts}`,
      delivery.providerStatus ?? "",
      delivery.sentAt?.toISOString() ?? "",
      delivery.deliveredAt?.toISOString() ?? "",
      delivery.failedAt?.toISOString() ?? "",
      delivery.lastError ?? "",
    ]);
  }

  const filename = `holy-life-message-deliveries-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse(`\uFEFF${csvRows(rows)}\r\n`, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
