import { StatusBadge } from "@/components/ui/panel-ui";

export function BlogPostStatusBadge({
  status,
}: {
  status: "DRAFT" | "PUBLISHED" | "SCHEDULED" | "ARCHIVED";
}) {
  const tone =
    status === "PUBLISHED"
      ? "success"
      : status === "SCHEDULED"
        ? "info"
        : status === "DRAFT"
          ? "warning"
          : "neutral";

  return <StatusBadge tone={tone}>{status}</StatusBadge>;
}
