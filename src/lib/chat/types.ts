export const CHAT_GUEST_COOKIE_NAME = "holy_life_chat_guest";

export const CHAT_DEPARTMENTS = [
  { key: "GENERAL", en: "General Help", bn: "সাধারণ সহায়তা" },
  { key: "APPOINTMENT", en: "Doctor & Booking", bn: "ডাক্তার ও বুকিং" },
  { key: "ORDER", en: "Shop & Order", bn: "শপ ও অর্ডার" },
  { key: "COURSE", en: "Courses & Cert", bn: "কোর্স ও সনদ" },
  { key: "BILLING", en: "Payment & Refund", bn: "পেমেন্ট ও রিফান্ড" },
] as const;

export type ChatDepartmentKey = (typeof CHAT_DEPARTMENTS)[number]["key"];

export type ChatStatusValue = "OPEN" | "ASSIGNED" | "RESOLVED" | "CLOSED";
export type ChatSenderTypeValue = "CUSTOMER" | "GUEST" | "STAFF" | "SYSTEM";

export const CHAT_QUICK_REPLIES = [
  {
    id: "greet",
    en: "Hello! Thanks for contacting Holy Life. How may I assist you today?",
    bn: "আসসালামু আলাইকুম! হোলি লাইফে যোগাযোগ করার জন্য ধন্যবাদ। আপনাকে কীভাবে সাহায্য করতে পারি?",
  },
  {
    id: "checking",
    en: "Thank you for sharing the details. I am checking this for you right now.",
    bn: "তথ্যটি দেওয়ার জন্য ধন্যবাদ। আমি এখনই আপনার বিষয়টি যাচাই করে দেখছি।",
  },
  {
    id: "booking",
    en: "You can book an online video or chamber appointment anytime from /appointment.",
    bn: "আপনি যেকোনো সময় /appointment পেজ থেকে অনলাইন ভিডিও কল বা চেম্বার সিরিয়াল বুক করতে পারবেন।",
  },
  {
    id: "order",
    en: "Please share your Order Code (e.g. HL-...) so I can check your delivery status.",
    bn: "অনুগ্রহ করে আপনার অর্ডার কোডটি (যেমন HL-...) শেয়ার করুন, আমি ডেলিভারি স্ট্যাটাস দেখে জানাচ্ছি।",
  },
  {
    id: "rx",
    en: "Your signed A4 prescription is available in Dashboard → Healthcare → Prescriptions.",
    bn: "আপনার সাইন করা A4 প্রেসক্রিপশন ড্যাশবোর্ডের Healthcare → Prescriptions সেকশনে পেয়ে যাবেন।",
  },
  {
    id: "closing",
    en: "I'm glad I could help! Feel free to message us anytime if you need anything else.",
    bn: "আপনাকে সাহায্য করতে পেরে আনন্দিত! আরও কোনো সহায়তার প্রয়োজন হলে যেকোনো সময় মেসেজ করবেন।",
  },
] as const;

export type SerializedChatMessage = {
  id: string;
  threadId: string;
  senderType: ChatSenderTypeValue;
  senderUserId: string | null;
  senderName: string;
  body: string;
  attachmentUrl: string | null;
  readByCustomerAt: string | null;
  readByStaffAt: string | null;
  createdAt: string;
};

export type SerializedChatThread = {
  id: string;
  code: string;
  userId: string | null;
  isGuest: boolean;
  visitorName: string;
  visitorPhone: string | null;
  visitorEmail: string | null;
  visitorIp: string | null;
  visitorUserAgent: string | null;
  department: string;
  subject: string | null;
  status: ChatStatusValue;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  customerUnreadCount: number;
  staffUnreadCount: number;
  lastMessagePreview: string | null;
  lastMessageAt: string;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ChatSseEvent =
  | { type: "message"; threadId: string; message: SerializedChatMessage; thread: SerializedChatThread }
  | { type: "thread-updated"; threadId: string; thread: SerializedChatThread }
  | { type: "read"; threadId: string; by: "customer" | "staff"; readAt: string }
  | { type: "typing"; threadId: string; by: "customer" | "staff"; name: string; isTyping: boolean }
  | { type: "status"; threadId: string; status: ChatStatusValue; thread: SerializedChatThread };

const VALID_DEPARTMENTS = new Set<string>(CHAT_DEPARTMENTS.map((d) => d.key));

export function isValidChatDepartment(value: unknown): value is ChatDepartmentKey {
  return typeof value === "string" && VALID_DEPARTMENTS.has(value.toUpperCase());
}

export function normalizeChatDepartment(value: unknown): ChatDepartmentKey {
  if (typeof value === "string") {
    const upper = value.trim().toUpperCase();
    if (VALID_DEPARTMENTS.has(upper)) return upper as ChatDepartmentKey;
  }
  return "GENERAL";
}

export function sanitizeChatBody(value: unknown, maxLen = 2000): string {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n/g, "\n").trim().slice(0, maxLen);
}

export function sanitizeVisitorName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, 80);
}

export function sanitizeChatAttachmentUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, 400);
  if (!trimmed) return null;
  if (trimmed.startsWith("/api/media/")) return trimmed;
  return null;
}

export function generateChatCode(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase().padEnd(5, "0");
  return `LC-${y}${m}${d}-${rand}`;
}

export function previewChatMessage(body: string, hasAttachment: boolean): string {
  const clean = body.replace(/\s+/g, " ").trim();
  if (clean) return clean.length > 90 ? `${clean.slice(0, 87)}...` : clean;
  return hasAttachment ? "Sent an image attachment" : "";
}
