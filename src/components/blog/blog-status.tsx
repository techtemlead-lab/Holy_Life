import { StatusBadge } from "@/components/ui/panel-ui";

export function BlogPostStatusBadge({
  status,
}: {
  status: "DRAFT" | "REVIEW" | "PUBLISHED" | "SCHEDULED" | "ARCHIVED";
}) {
  const tone =
    status === "PUBLISHED"
      ? "success"
      : status === "SCHEDULED"
        ? "info"
        : status === "REVIEW"
          ? "info"
          : status === "DRAFT"
            ? "warning"
            : "neutral";

  return <StatusBadge tone={tone}>{status}</StatusBadge>;
}
