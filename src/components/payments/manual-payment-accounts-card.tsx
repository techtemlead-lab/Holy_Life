"use client";

import { useState } from "react";
import { CheckCircle2, Save, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ManualPaymentAccountConfig } from "@/lib/finance/manual-accounts-config";

export function ManualPaymentAccountsCard({
  initialConfig,
  canWrite,
}: {
  initialConfig: ManualPaymentAccountConfig;
  canWrite: boolean;
}) {
  const [config, setConfig] = useState<ManualPaymentAccountConfig>(initialConfig);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite) return;
    setSaving(true);
    setSavedMessage(null);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/admin/payment-gateways/manual-accounts", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        config?: ManualPaymentAccountConfig;
      };
      if (!response.ok || !data.ok) {
        setErrorMessage(data.error || "Could not save manual payment accounts.");
        return;
      }
      if (data.config) setConfig(data.config);
      setSavedMessage("Manual payment receiving numbers saved and live on checkout & appointments.");
    } catch {
      setErrorMessage("Network error while saving manual payment settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-border bg-card p-5 shadow-xs sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800/60 dark:bg-teal-950/50 dark:text-teal-200">
            <Smartphone className="size-5" />
          </span>
          <div className="space-y-0.5">
            <h2 className="text-base font-bold tracking-tight text-foreground">
              Manual Payment Accounts (bKash / Nagad / Rocket / Bank)
            </h2>
            <p className="text-xs text-muted-foreground">
              Customers send payment to these numbers and submit their unique Transaction ID (TrxID) for admin verification across E-commerce &amp; Appointments.
            </p>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 py-1.5 text-xs font-semibold text-foreground">
          <input
            checked={config.enabled}
            className="size-4 accent-emerald-700"
            disabled={!canWrite}
            onChange={(event) => setConfig((prev) => ({ ...prev, enabled: event.target.checked }))}
            type="checkbox"
          />
          <span>{config.enabled ? "Enabled" : "Disabled"}</span>
        </label>
      </div>

      <form className="space-y-4" onSubmit={handleSave}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-bold text-foreground" htmlFor="manual-bkash-number">
                bKash Number
              </Label>
              <select
                className="h-7 rounded-md border border-input bg-background px-2 text-[11px] font-medium"
                disabled={!canWrite}
                onChange={(event) => setConfig((prev) => ({ ...prev, bkashType: event.target.value }))}
                value={config.bkashType}
              >
                <option value="Personal">Personal</option>
                <option value="Merchant">Merchant</option>
                <option value="Agent">Agent</option>
              </select>
            </div>
            <Input
              disabled={!canWrite}
              id="manual-bkash-number"
              maxLength={40}
              onChange={(event) => setConfig((prev) => ({ ...prev, bkashNumber: event.target.value }))}
              placeholder="01XXXXXXXXX"
              value={config.bkashNumber}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-bold text-foreground" htmlFor="manual-nagad-number">
                Nagad Number
              </Label>
              <select
                className="h-7 rounded-md border border-input bg-background px-2 text-[11px] font-medium"
                disabled={!canWrite}
                onChange={(event) => setConfig((prev) => ({ ...prev, nagadType: event.target.value }))}
                value={config.nagadType}
              >
                <option value="Personal">Personal</option>
                <option value="Merchant">Merchant</option>
                <option value="Agent">Agent</option>
              </select>
            </div>
            <Input
              disabled={!canWrite}
              id="manual-nagad-number"
              maxLength={40}
              onChange={(event) => setConfig((prev) => ({ ...prev, nagadNumber: event.target.value }))}
              placeholder="01XXXXXXXXX"
              value={config.nagadNumber}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-bold text-foreground" htmlFor="manual-rocket-number">
                Rocket Number
              </Label>
              <select
                className="h-7 rounded-md border border-input bg-background px-2 text-[11px] font-medium"
                disabled={!canWrite}
                onChange={(event) => setConfig((prev) => ({ ...prev, rocketType: event.target.value }))}
                value={config.rocketType}
              >
                <option value="Personal">Personal</option>
                <option value="Merchant">Merchant</option>
                <option value="Agent">Agent</option>
              </select>
            </div>
            <Input
              disabled={!canWrite}
              id="manual-rocket-number"
              maxLength={40}
              onChange={(event) => setConfig((prev) => ({ ...prev, rocketNumber: event.target.value }))}
              placeholder="01XXXXXXXXX-X"
              value={config.rocketNumber}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold" htmlFor="manual-bank-details">
              Bank Transfer Details (optional)
            </Label>
            <Textarea
              disabled={!canWrite}
              id="manual-bank-details"
              maxLength={600}
              onChange={(event) => setConfig((prev) => ({ ...prev, bankDetails: event.target.value }))}
              placeholder="Bank name, Account name, Account number, Branch, Routing number..."
              rows={2}
              value={config.bankDetails}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold" htmlFor="manual-instructions">
              Customer Instructions
            </Label>
            <Textarea
              disabled={!canWrite}
              id="manual-instructions"
              maxLength={600}
              onChange={(event) => setConfig((prev) => ({ ...prev, instructions: event.target.value }))}
              placeholder="Send exact amount via bKash/Nagad/Rocket and paste the TrxID below."
              rows={2}
              value={config.instructions}
            />
          </div>
        </div>

        {savedMessage ? (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
            <span>{savedMessage}</span>
          </div>
        ) : null}

        {errorMessage ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {errorMessage}
          </div>
        ) : null}

        {canWrite ? (
          <div className="flex justify-end">
            <Button
              className="gap-1.5 bg-teal-700 !text-white hover:bg-teal-800"
              disabled={saving}
              style={{ backgroundColor: "#0f766e", color: "#ffffff" }}
              type="submit"
            >
              <Save className="size-4" />
              <span>{saving ? "Saving..." : "Save manual payment accounts"}</span>
            </Button>
          </div>
        ) : null}
      </form>
    </Card>
  );
}
