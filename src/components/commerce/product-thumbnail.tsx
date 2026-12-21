"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";

export function ProductThumbnail({
  src,
  alt,
}: {
  src: string | null;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className="flex h-12 w-12 min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-muted-foreground">
        <Icon name="package" size={18} />
      </span>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      alt={alt}
      className="h-12 w-12 min-h-12 min-w-12 shrink-0 rounded-lg border border-border bg-muted object-cover"
      decoding="async"
      height={48}
      loading="eager"
      onError={() => setFailed(true)}
      src={src}
      width={48}
    />
  );
}
