"use client";

import { useEffect } from "react";
import { toast } from "@/lib/ui/toast";

export function ClinicalFlash({ success, error }: { success?: string; error?: string }) {
  useEffect(() => {
    if (error) {
      toast.error(error, { id: `clinical:error:${error}`, title: "Action required" });
    } else if (success) {
      toast.success(success, { id: `clinical:success:${success}`, title: "Saved" });
    }
  }, [success, error]);

  return null;
}
