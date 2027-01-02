"use client";

import { useEffect, useState, type ReactNode } from "react";
import { HeartPulse, ListChecks, Settings2, Users, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type ProgramDetailTabKey = "live" | "health" | "subscribers" | "milestones" | "settings";

export function ProgramDetailTabs({
  defaultTab,
  liveCount,
  liveNowCount,
  healthLogCount = 0,
  subscriberCount,
  milestoneCount,
  canManage,
  isBn,
  liveContent,
  healthContent,
  subscribersContent,
  milestonesContent,
  settingsContent,
}: {
  defaultTab: ProgramDetailTabKey;
  liveCount: number;
  liveNowCount: number;
  healthLogCount?: number;
  subscriberCount: number;
  milestoneCount: number;
  canManage: boolean;
  isBn: boolean;
  liveContent: ReactNode;
  healthContent?: ReactNode;
  subscribersContent: ReactNode;
  milestonesContent: ReactNode;
  settingsContent?: ReactNode;
}) {
  const [tab, setTab] = useState<ProgramDetailTabKey>(defaultTab);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash === "#live-sessions") {
        setTab("live");
      } else if (hash === "#health-tracker" || hash === "#health") {
        setTab("health");
      } else if (hash === "#subscribers") {
        setTab("subscribers");
      } else if (hash === "#milestones") {
        setTab("milestones");
      } else if (hash === "#settings" && canManage) {
        setTab("settings");
      }
    };
    const frame = window.requestAnimationFrame(syncFromHash);
    window.addEventListener("hashchange", syncFromHash);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", syncFromHash);
    };
  }, [canManage]);

  function handleChange(next: string) {
    const value = next as ProgramDetailTabKey;
    setTab(value);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", value);
    window.history.replaceState(null, "", url.toString());
  }

  return (
    <Tabs className="w-full gap-5" onValueChange={handleChange} value={tab}>
      <div className="overflow-x-auto pb-1">
        <TabsList className="h-auto w-full min-w-max justify-start gap-1 rounded-2xl border border-border bg-card p-1.5 shadow-2xs sm:w-fit">
          <TabsTrigger
            className="cursor-pointer gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold data-[state=active]:bg-[#0C2E28] data-[state=active]:text-white sm:text-sm"
            value="live"
          >
            <Video className="size-4" />
            <span>{isBn ? "লাইভ ক্লাস" : "Live Classes"}</span>
            {liveNowCount > 0 ? (
              <Badge className="ml-0.5 border-0 bg-rose-600 px-1.5 py-0 text-[10px] font-bold text-white">
                {liveNowCount} LIVE
              </Badge>
            ) : (
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground [[data-state=active]_&]:bg-white/15 [[data-state=active]_&]:text-white">
                {liveCount}
              </span>
            )}
          </TabsTrigger>

          <TabsTrigger
            className="cursor-pointer gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold data-[state=active]:bg-[#0C2E28] data-[state=active]:text-white sm:text-sm"
            value="health"
          >
            <HeartPulse className="size-4" />
            <span>{isBn ? "হেলথ ট্র্যাকার ও গড়" : "Health Analytics"}</span>
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground [[data-state=active]_&]:bg-white/15 [[data-state=active]_&]:text-white">
              {healthLogCount}
            </span>
          </TabsTrigger>

          <TabsTrigger
            className="cursor-pointer gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold data-[state=active]:bg-[#0C2E28] data-[state=active]:text-white sm:text-sm"
            value="subscribers"
          >
            <Users className="size-4" />
            <span>{isBn ? "সাবস্ক্রাইবার" : "Subscribers"}</span>
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground [[data-state=active]_&]:bg-white/15 [[data-state=active]_&]:text-white">
              {subscriberCount}
            </span>
          </TabsTrigger>

          <TabsTrigger
            className="cursor-pointer gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold data-[state=active]:bg-[#0C2E28] data-[state=active]:text-white sm:text-sm"
            value="milestones"
          >
            <ListChecks className="size-4" />
            <span>{isBn ? "মাইলস্টোন ও তথ্য" : "Overview & Milestones"}</span>
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground [[data-state=active]_&]:bg-white/15 [[data-state=active]_&]:text-white">
              {milestoneCount}
            </span>
          </TabsTrigger>

          {canManage ? (
            <TabsTrigger
              className="cursor-pointer gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold data-[state=active]:bg-[#0C2E28] data-[state=active]:text-white sm:text-sm"
              value="settings"
            >
              <Settings2 className="size-4" />
              <span>{isBn ? "সেটিংস" : "Settings"}</span>
            </TabsTrigger>
          ) : null}
        </TabsList>
      </div>

      <TabsContent className="space-y-5" value="live">
        {liveContent}
      </TabsContent>

      <TabsContent className="space-y-5" value="health">
        {healthContent}
      </TabsContent>

      <TabsContent className="space-y-5" value="subscribers">
        {subscribersContent}
      </TabsContent>

      <TabsContent className="space-y-5" value="milestones">
        {milestonesContent}
      </TabsContent>

      {canManage ? (
        <TabsContent className="space-y-5" value="settings">
          {settingsContent}
        </TabsContent>
      ) : null}
    </Tabs>
  );
}
