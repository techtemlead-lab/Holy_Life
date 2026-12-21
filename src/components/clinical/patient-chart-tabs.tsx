"use client";

import { useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import type { PatientChartTab } from "@/lib/clinical/patient-tabs";
import { cn } from "@/lib/utils";

export function PatientChartTabs({
  initialTab,
  counts,
  prescriptionPanel,
  profilePanel,
  vitalsPanel,
  historyPanel,
}: {
  initialTab: PatientChartTab;
  counts: { vitals: number; visits: number; prescriptions: number };
  prescriptionPanel: ReactNode;
  profilePanel: ReactNode;
  vitalsPanel: ReactNode;
  historyPanel: ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<PatientChartTab>(initialTab);

  const tabs: Array<{
    id: PatientChartTab;
    label: string;
    icon: IconName;
    badge?: number;
  }> = [
    { id: "prescription", label: "Write Prescription", icon: "clipboard" },
    { id: "profile", label: "Clinical Profile & Follow-up", icon: "profile" },
    { id: "vitals", label: "Vitals & Health Data", icon: "activity", badge: counts.vitals },
    {
      id: "history",
      label: "Visit History & Prescriptions",
      icon: "calendar",
      badge: counts.visits + counts.prescriptions,
    },
  ];

  const panels: Record<PatientChartTab, ReactNode> = {
    prescription: prescriptionPanel,
    profile: profilePanel,
    vitals: vitalsPanel,
    history: historyPanel,
  };

  return (
    <div className="patient-chart-tabs space-y-4">
      <div
        aria-label="Patient chart sections"
        className="patient-chart-tablist no-print inline-flex w-full flex-wrap gap-1.5 rounded-2xl border border-emerald-900/10 bg-emerald-50/70 p-1.5 shadow-2xs dark:border-emerald-400/15 dark:bg-emerald-950/35 sm:w-fit"
        role="tablist"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              aria-selected={active}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-all sm:text-sm cursor-pointer",
                active
                  ? "bg-card text-emerald-900 border border-emerald-200/90 shadow-xs font-semibold dark:bg-emerald-900/40 dark:text-emerald-100 dark:border-emerald-500/35"
                  : "border border-transparent text-muted-foreground hover:bg-card/70 hover:text-foreground",
              )}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              type="button"
            >
              <Icon name={tab.icon} size={15} />
              <span>{tab.label}</span>
              {typeof tab.badge === "number" ? (
                <span
                  className={cn(
                    "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                    active
                      ? "bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950"
                      : "bg-card text-muted-foreground border border-border",
                  )}
                >
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div
        className={`patient-tab-panel${activeTab === "prescription" ? " is-rx-panel" : ""}`}
        role="tabpanel"
      >
        {panels[activeTab]}
      </div>
    </div>
  );
}
