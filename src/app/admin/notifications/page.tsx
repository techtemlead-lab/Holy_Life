import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DashboardNotificationKind, DepartmentCode, Prisma } from "@/generated/prisma/client";
import {
  AdminNotificationsFeed,
  type AdminNotificationRow,
} from "@/components/admin/admin-notifications-feed";
import {
  ManagementModeTabs,
  ManagementSearch,
  MetricCard,
  PageHeader,
  SectionCard,
} from "@/components/ui/panel-ui";
import { requireAdminSession } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/session";
import { buildPageWindow, computePaginationMeta, parsePageNumber } from "@/lib/commerce/pagination";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

function buildNotificationsHref(params: Record<string, string | undefined>) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && value.trim()) sp.set(key, value.trim());
  }
  const qs = sp.toString();
  return qs ? `/admin/notifications?${qs}` : "/admin/notifications";
}

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    success?: string;
    error?: string;
    q?: string;
    view?: string;
    scope?: string;
    read?: string;
    kind?: string;
    department?: string;
    page?: string;
  }>;
}) {
  const session = await requireAdminSession("/admin/notifications");
  const canManage = hasPermission(session.user, "system.notifications.notification.manage");
  const query = await searchParams;

  const mode = canManage && (query.view === "add" || Boolean(query.error)) ? "add" : "data";
  const scope: "all" | "mine" | "broadcasts" = canManage
    ? query.scope === "mine" || query.scope === "broadcasts"
      ? query.scope
      : "all"
    : "mine";
  const q = (query.q ?? "").trim().slice(0, 120);
  const read = ["READ", "UNREAD"].includes(query.read ?? "") ? (query.read ?? "") : "";
  const kind = ["INFO", "SUCCESS", "WARNING", "ACTION"].includes(query.kind ?? "")
    ? (query.kind ?? "")
    : "";
  const department = ["HEALTHCARE", "COMMERCE", "LEARNING", "SYSTEM"].includes(
    query.department ?? "",
  )
    ? (query.department ?? "")
    : "";
  const requestedPage = parsePageNumber(query.page);

  const scopeWhere: Prisma.DashboardNotificationWhereInput =
    scope === "mine"
      ? { userId: session.user.id }
      : scope === "broadcasts"
        ? { dedupeKey: { startsWith: "admin:" } }
        : {};

  const filteredWhere: Prisma.DashboardNotificationWhereInput = {
    ...scopeWhere,
    ...(read === "READ" ? { isRead: true } : read === "UNREAD" ? { isRead: false } : {}),
    ...(kind ? { kind: kind as DashboardNotificationKind } : {}),
    ...(department ? { department: department as DepartmentCode } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { message: { contains: q, mode: "insensitive" } },
            { user: { name: { contains: q, mode: "insensitive" } } },
            { user: { email: { contains: q, mode: "insensitive" } } },
            { user: { phone: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  let totalMatching = 0;
  let unreadInScope = 0;
  let myUnreadCount = 0;
  let rows: AdminNotificationRow[] = [];
  let pagination = computePaginationMeta({ totalItems: 0, page: 1, pageSize: PAGE_SIZE });

  if (mode === "data") {
    const [totalCount, scopeUnread, ownUnread] = await Promise.all([
      db.dashboardNotification.count({ where: filteredWhere }),
      db.dashboardNotification.count({ where: { ...scopeWhere, isRead: false } }),
      db.dashboardNotification.count({ where: { userId: session.user.id, isRead: false } }),
    ]);

    totalMatching = totalCount;
    unreadInScope = scopeUnread;
    myUnreadCount = ownUnread;
    pagination = computePaginationMeta({
      totalItems: totalCount,
      page: requestedPage,
      pageSize: PAGE_SIZE,
    });

    const dbRows = await db.dashboardNotification.findMany({
      where: filteredWhere,
      include: {
        user: { select: { name: true, email: true, phone: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.pageSize,
    });

    rows = dbRows.map((item) => ({
      id: item.id,
      userId: item.userId,
      kind: item.kind,
      department: item.department ?? "SYSTEM",
      title: item.title,
      message: item.message,
      href: item.href,
      isRead: item.isRead,
      createdAt: item.createdAt.toISOString(),
      recipientName: item.user.name,
      recipientContact: item.user.email ?? item.user.phone ?? null,
      isBroadcast: item.dedupeKey?.startsWith("admin:") ?? false,
    }));
  }

  const pageWindow = buildPageWindow(pagination.page, pagination.totalPages);
  const pageHref = (targetPage: number) =>
    buildNotificationsHref({
      scope: canManage && scope !== "all" ? scope : undefined,
      q: q || undefined,
      read: read || undefined,
      kind: kind || undefined,
      department: department || undefined,
      page: targetPage > 1 ? String(targetPage) : undefined,
    });

  const hasActiveFilters = Boolean(
    read || kind || department || (canManage && scope !== "all"),
  );

  return (
    <div className="admin-page management-mode-stack">
      <PageHeader
        description={
          canManage
            ? "View, search, open, and mark read across all platform notifications, your inbox, and admin broadcasts."
            : "Review and manage your personal notifications."
        }
        eyebrow="In-app notifications"
        title="Notification center"
      />

      {canManage ? (
        <ManagementModeTabs
          addLabel="Add notification"
          baseHref="/admin/notifications"
          dataLabel="Notifications"
          mode={mode}
        />
      ) : null}

      {query.success ? (
        <div className="notice-box notice-success">
          <strong>Success</strong>
          <p>{query.success}</p>
        </div>
      ) : null}
      {query.error ? (
        <div className="notice-box notice-danger">
          <strong>Action required</strong>
          <p>{query.error}</p>
        </div>
      ) : null}

      {mode === "data" ? (
        <>
          <div className="metric-grid">
            <MetricCard
              helper={hasActiveFilters || q ? "Filtered results" : "In selected scope"}
              icon="bell"
              label="Total notifications"
              tone="neutral"
              value={String(totalMatching)}
            />
            <MetricCard
              helper={scope === "all" ? "Across all users" : scope === "broadcasts" ? "Broadcast alerts" : "Your inbox"}
              icon="activity"
              label="Unread in view"
              tone={unreadInScope > 0 ? "warning" : "success"}
              value={String(unreadInScope)}
            />
            <MetricCard
              helper="Synced with bell icon"
              icon="check"
              label="My unread"
              tone={myUnreadCount > 0 ? "warning" : "success"}
              value={String(myUnreadCount)}
            />
          </div>

          <SectionCard
            description={
              pagination.totalItems > 0
                ? `Showing ${pagination.startItem}–${pagination.endItem} of ${pagination.totalItems}`
                : "No matching notifications"
            }
            title="Notification data"
          >
            <ManagementSearch
              action="/admin/notifications"
              filterCount={canManage ? 4 : 3}
              hasActiveFilters={hasActiveFilters}
              placeholder="Search title, message or recipient"
              query={q}
              resultLabel={`${totalMatching} matched`}
            >
              {canManage ? (
                <select
                  aria-label="Filter notifications by scope"
                  className="management-filter-control"
                  defaultValue={scope}
                  name="scope"
                >
                  <option value="all">All notifications</option>
                  <option value="mine">My inbox</option>
                  <option value="broadcasts">Admin broadcasts</option>
                </select>
              ) : null}
              <select
                aria-label="Filter notifications by read state"
                className="management-filter-control"
                defaultValue={read}
                name="read"
              >
                <option value="">Read + unread</option>
                <option value="UNREAD">Unread</option>
                <option value="READ">Read</option>
              </select>
              <select
                aria-label="Filter notifications by kind"
                className="management-filter-control"
                defaultValue={kind}
                name="kind"
              >
                <option value="">All kinds</option>
                <option value="INFO">Info</option>
                <option value="SUCCESS">Success</option>
                <option value="WARNING">Warning</option>
                <option value="ACTION">Action</option>
              </select>
              <select
                aria-label="Filter notifications by department"
                className="management-filter-control"
                defaultValue={department}
                name="department"
              >
                <option value="">All departments</option>
                <option value="HEALTHCARE">Healthcare</option>
                <option value="COMMERCE">Commerce</option>
                <option value="LEARNING">Learning</option>
                <option value="SYSTEM">System</option>
              </select>
            </ManagementSearch>

            <AdminNotificationsFeed
              currentUserId={session.user.id}
              notifications={rows}
              readFilter={read}
              scope={scope}
              totalUnreadInScope={unreadInScope}
            />

            {pagination.totalPages > 1 ? (
              <nav
                aria-label="Notifications pagination"
                className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4"
              >
                <span className="text-xs text-slate-500">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    aria-disabled={!pagination.hasPreviousPage}
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition",
                      pagination.hasPreviousPage
                        ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        : "pointer-events-none border-slate-100 bg-slate-50 text-slate-300",
                    )}
                    href={pageHref(Math.max(1, pagination.page - 1))}
                  >
                    <ChevronLeft className="size-3.5" />
                    Prev
                  </Link>
                  {pageWindow.map((entry, idx) =>
                    entry === "ellipsis" ? (
                      <span className="px-1.5 text-xs text-slate-400" key={`ellipsis-${idx}`}>
                        …
                      </span>
                    ) : (
                      <Link
                        aria-current={entry === pagination.page ? "page" : undefined}
                        className={cn(
                          "inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2.5 text-xs font-semibold tabular-nums transition",
                          entry === pagination.page
                            ? "border-teal-700 bg-teal-700 text-white!"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                        )}
                        href={pageHref(entry)}
                        key={entry}
                        style={entry === pagination.page ? { color: "#ffffff" } : undefined}
                      >
                        {entry}
                      </Link>
                    ),
                  )}
                  <Link
                    aria-disabled={!pagination.hasNextPage}
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition",
                      pagination.hasNextPage
                        ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        : "pointer-events-none border-slate-100 bg-slate-50 text-slate-300",
                    )}
                    href={pageHref(Math.min(pagination.totalPages, pagination.page + 1))}
                  >
                    Next
                    <ChevronRight className="size-3.5" />
                  </Link>
                </div>
              </nav>
            ) : null}
          </SectionCard>
        </>
      ) : (
        <SectionCard title="Add notification">
          <form action="/api/admin/notifications/send" className="admin-form-stack" method="post">
            <div className="two-column-grid">
              <label className="form-field">
                <span>Target</span>
                <select defaultValue="ALL" name="target">
                  <option value="ALL">All active users</option>
                  <option value="USER">One user</option>
                </select>
              </label>
              <label className="form-field">
                <span>User email or phone</span>
                <input name="recipient" placeholder="Required only for One user" />
              </label>
            </div>
            <div className="two-column-grid">
              <label className="form-field">
                <span>Kind</span>
                <select defaultValue="INFO" name="kind">
                  <option>INFO</option>
                  <option>SUCCESS</option>
                  <option>WARNING</option>
                  <option>ACTION</option>
                </select>
              </label>
              <label className="form-field">
                <span>Department label</span>
                <select defaultValue="SYSTEM" name="department">
                  <option>HEALTHCARE</option>
                  <option>COMMERCE</option>
                  <option>LEARNING</option>
                  <option>SYSTEM</option>
                </select>
              </label>
            </div>
            <label className="form-field">
              <span>Title</span>
              <input maxLength={160} name="title" required />
            </label>
            <label className="form-field">
              <span>Message</span>
              <textarea maxLength={1000} name="message" rows={4} />
            </label>
            <label className="form-field">
              <span>Dashboard link</span>
              <input maxLength={300} name="href" placeholder="/dashboard/..." />
            </label>
            <button className="ui-button ui-button-primary" type="submit">
              Add notification
            </button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}
