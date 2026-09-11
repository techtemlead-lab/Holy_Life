import type { QuickWhatsAppContext } from "@/lib/messaging/whatsapp";

export function WhatsAppQuickButton({
  contextType,
  contextId,
  returnTo,
  label = "WhatsApp",
  variant = "secondary",
}: {
  contextType: QuickWhatsAppContext;
  contextId: string;
  returnTo: string;
  label?: string;
  variant?: "primary" | "secondary" | "quiet";
}) {
  return (
    <form
      action="/api/admin/messages/whatsapp/quick"
      className="whatsapp-quick-message-form"
      method="post"
      target="_blank"
    >
      <input name="contextType" type="hidden" value={contextType} />
      <input name="contextId" type="hidden" value={contextId} />
      <input name="returnTo" type="hidden" value={returnTo} />
      <button className={`ui-button ui-button-${variant}`} type="submit">
        {label}
      </button>
    </form>
  );
}
