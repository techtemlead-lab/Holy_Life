"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import type { PatientChartTab } from "@/lib/clinical/patient-tabs";
import { cn } from "@/lib/utils";

type PatientChartTabMeta = {
  id: PatientChartTab;
  label: string;
  icon: IconName;
  badge?: number;
};

type PatientChartSideContextValue = {
  activeTab: PatientChartTab;
  setActiveTab: (tab: PatientChartTab) => void;
  tabs: PatientChartTabMeta[];
  sideSummary: ReactNode;
  sideActions?: ReactNode;
};

const PatientChartSideContext = createContext<PatientChartSideContextValue | null>(null);

export function PatientChartSidePanel() {
  const ctx = useContext(PatientChartSideContext);
  if (!ctx) return null;

  return (
    <div className="space-y-3" data-patient-chart-side-panel="true">
      {ctx.sideSummary}

      <div
        aria-label="Patient chart sections"
        className="grid grid-cols-1 gap-1 rounded-xl border border-emerald-900/10 bg-emerald-50/60 p-1 dark:border-emerald-400/15 dark:bg-emerald-950/35"
        role="tablist"
      >
        {ctx.tabs.map((tab) => {
          const active = ctx.activeTab === tab.id;
          return (
            <button
              aria-selected={active}
              className={cn(
                "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-all",
                active
                  ? "border border-emerald-200/90 bg-card font-semibold text-emerald-900 shadow-xs dark:border-emerald-500/35 dark:bg-emerald-900/50 dark:text-emerald-100"
                  : "border border-transparent text-muted-foreground hover:bg-card/70 hover:text-foreground",
              )}
              key={tab.id}
              onClick={() => ctx.setActiveTab(tab.id)}
              role="tab"
              type="button"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon name={tab.icon} size={14} />
                <span className="truncate">{tab.label}</span>
              </span>
              {typeof tab.badge === "number" ? (
                <span
                  className={cn(
                    "inline-flex min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                    active
                      ? "bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950"
                      : "border border-border bg-card text-muted-foreground",
                  )}
                >
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {ctx.sideActions ? <div className="space-y-2">{ctx.sideActions}</div> : null}
    </div>
  );
}

export function PatientChartTabs({
  initialTab,
  counts,
  sideSummary,
  sideActions,
  prescriptionPanel,
  profilePanel,
  vitalsPanel,
  historyPanel,
}: {
  initialTab: PatientChartTab;
  counts: { vitals: number; visits: number; prescriptions: number };
  sideSummary: ReactNode;
  sideActions?: ReactNode;
  prescriptionPanel: ReactNode;
  profilePanel: ReactNode;
  vitalsPanel: ReactNode;
  historyPanel: ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<PatientChartTab>(initialTab);

  const tabs: PatientChartTabMeta[] = [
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
    <PatientChartSideContext.Provider
      value={{ activeTab, setActiveTab, tabs, sideSummary, sideActions }}
    >
      {activeTab === "prescription" ? (
        <div className="patient-tab-panel is-rx-panel" role="tabpanel">
          {prescriptionPanel}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_316px]">
          <div className="patient-tab-panel min-w-0" role="tabpanel">
            {panels[activeTab]}
          </div>
          <aside className="no-print xl:sticky xl:top-[72px] rounded-2xl border border-border bg-card p-3 shadow-xs">
            <PatientChartSidePanel />
          </aside>
        </div>
      )}
    </PatientChartSideContext.Provider>
  );
}
