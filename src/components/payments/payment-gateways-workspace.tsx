"use client";

import { useCallback, useState } from "react";
import PaymentGatewaysManager from "@/components/payments/payment-gateways-manager";
import type { SaveGatewayPayload, UnifiedGatewayRecord } from "@/lib/payments/gateway/catalog";

async function readJsonSafe(response: Response): Promise<Record<string, unknown>> {
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(typeof data.message === "string" ? data.message : `Request failed (${response.status}).`);
  }
  return data;
}

export function PaymentGatewaysWorkspace({
  scope,
  scopeLabel,
  doctorSlug,
  canWrite,
  initialItems,
}: {
  scope: "platform" | "doctor";
  scopeLabel?: string;
  doctorSlug?: string;
  canWrite: boolean;
  initialItems: UnifiedGatewayRecord[];
}) {
  const [items, setItems] = useState<UnifiedGatewayRecord[]>(initialItems);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleRefresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await readJsonSafe(
        await fetch("/api/admin/payment-gateways", { method: "GET", cache: "no-store" }),
      );
      if (Array.isArray(data.items)) {
        setItems(data.items as UnifiedGatewayRecord[]);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleSave = useCallback(async (payload: SaveGatewayPayload) => {
    setIsSaving(true);
    try {
      const res = await readJsonSafe(
        await fetch("/api/admin/payment-gateways", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        }),
      );
      return res;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const handleToggleActive = useCallback(
    async (item: UnifiedGatewayRecord, nextActive: boolean) => {
      return readJsonSafe(
        await fetch(`/api/admin/payment-gateways/${encodeURIComponent(item.provider)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ is_active: nextActive }),
        }),
      );
    },
    [],
  );

  const handleDelete = useCallback(async (item: UnifiedGatewayRecord) => {
    return readJsonSafe(
      await fetch(`/api/admin/payment-gateways/${encodeURIComponent(item.provider)}`, {
        method: "DELETE",
      }),
    );
  }, []);

  const handleTest = useCallback(async (item: UnifiedGatewayRecord) => {
    const res = await fetch(
      `/api/admin/payment-gateways/${encodeURIComponent(item.provider)}/test`,
      { method: "POST" },
    );
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      missing_fields?: string[];
    };
    if (!res.ok && data.ok !== false) {
      throw new Error(data.message || `Test failed (${res.status}).`);
    }
    return data;
  }, []);

  return (
    <PaymentGatewaysManager
      canWrite={canWrite}
      doctorSlug={doctorSlug}
      isLoading={isLoading}
      isSaving={isSaving}
      items={items}
      onDelete={handleDelete}
      onRefresh={handleRefresh}
      onSave={handleSave}
      onTest={handleTest}
      onToggleActive={handleToggleActive}
      scope={scope}
      scopeLabel={scopeLabel}
    />
  );
}
