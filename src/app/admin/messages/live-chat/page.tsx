import { redirect } from "next/navigation";
import { AdminLiveChatDesk } from "@/components/chat/admin-live-chat-desk";
import { PageHeader } from "@/components/ui/panel-ui";
import { requireAdminSession } from "@/lib/auth/authorization";
import { canAccessLiveChatDesk, listStaffChatThreads } from "@/lib/chat/service";

export const dynamic = "force-dynamic";

export default async function AdminLiveChatPage({
  searchParams,
}: {
  searchParams: Promise<{ threadId?: string }>;
}) {
  const [session, query] = await Promise.all([
    requireAdminSession("/admin/messages/live-chat"),
    searchParams,
  ]);
  if (!canAccessLiveChatDesk(session.user)) {
    redirect("/admin?error=permission-denied");
  }

  const data = await listStaffChatThreads({});

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Communications", href: "/admin/messages" },
          { label: "Live chat" },
        ]}
        description="Real-time SSE inbox for website visitors and registered members — reply, share images, assign agents, and resolve conversations live."
        eyebrow="Realtime support desk"
        title="Live chat inbox"
      />

      <AdminLiveChatDesk
        currentUserId={session.user.id}
        initialCounts={data.counts}
        initialThreadId={query.threadId}
        initialThreads={data.threads}
        initialUnreadTotal={data.unreadTotal}
        staffAgents={data.staffAgents}
      />
    </div>
  );
}
