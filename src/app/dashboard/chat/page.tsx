import { MemberLiveChatWorkspace } from "@/components/chat/member-live-chat-workspace";
import { PageHeader } from "@/components/ui/panel-ui";
import { requireAuthenticatedSession } from "@/lib/auth/authorization";
import { getVisitorChatSession } from "@/lib/chat/service";

export const dynamic = "force-dynamic";

export default async function MemberLiveChatPage({
  searchParams,
}: {
  searchParams: Promise<{ threadId?: string }>;
}) {
  const [session, query] = await Promise.all([
    requireAuthenticatedSession("/dashboard/chat"),
    searchParams,
  ]);
  const data = await getVisitorChatSession({
    user: session.user,
    guestTokenHash: null,
    threadId: query.threadId,
  });

  return (
    <div className="dashboard-page member-page-stack space-y-4">
      <PageHeader
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Live chat" }]}
        description="Chat in real time with our clinical coordinators and customer support team."
        eyebrow="Instant messaging"
        title="Live chat support"
      />

      <MemberLiveChatWorkspace
        initialActiveThread={data.activeThread}
        initialMessages={data.messages}
        initialThreads={data.threads}
        memberName={session.user.name}
      />
    </div>
  );
}
