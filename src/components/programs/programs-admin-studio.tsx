"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  ExternalLink,
  Plus,
  Radio,
  Search,
  Settings2,
  Users,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type AdminProgramCardItem = {
  id: string;
  slug: string;
  name: string;
  nameBn: string | null;
  summary: string | null;
  coverImageUrl?: string;
  whoBenefits: string[];
  coachName: string;
  price: number;
  currency: string;
  durationDays: number;
  status: "DRAFT" | "ACTIVE" | "INACTIVE" | "ARCHIVED";
  enrollmentCount: number;
  liveSessionCount: number;
  activeLiveCount: number;
  nextLiveRoomCode: string | null;
  nextLiveTitle: string | null;
};

export function ProgramsAdminStudio({
  programs,
  canManage,
  stats,
}: {
  programs: AdminProgramCardItem[];
  canManage: boolean;
  stats: {
    total: number;
    freeCount: number;
    paidCount: number;
    totalSubscribers: number;
    liveNowCount: number;
  };
}) {
  const [query, setQuery] = useState("");
  const [priceFilter, setPriceFilter] = useState<"ALL" | "FREE" | "PAID">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "DRAFT">("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return programs.filter((p) => {
      if (priceFilter === "FREE" && p.price > 0) return false;
      if (priceFilter === "PAID" && p.price <= 0) return false;
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.nameBn ?? "").toLowerCase().includes(q) ||
        p.coachName.toLowerCase().includes(q) ||
        p.whoBenefits.some((b) => b.toLowerCase().includes(q))
      );
    });
  }, [priceFilter, programs, query, statusFilter]);

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Live Group Health Programs
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Programs &amp; Live Classes
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Create free or paid health programs like courses, highlight who benefits most, and host interactive group video calls with patients.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            className="ui-button ui-button-secondary inline-flex items-center gap-1.5"
            href="/admin/healthcare/programs/live"
          >
            <Radio className="size-4 text-rose-500" />
            Live Classes Hub
          </Link>
          {canManage ? (
            <Link
              className="ui-button ui-button-primary inline-flex items-center gap-1.5"
              href="/admin/healthcare/programs/create"
            >
              <Plus className="size-4" />
              Create Program
            </Link>
          ) : null}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/80 shadow-2xs">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Programs</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{stats.total}</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Video className="size-5" />
            </span>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-2xs">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Free / Paid Split</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {stats.freeCount}{" "}
                <span className="text-sm font-medium text-muted-foreground">/ {stats.paidCount}</span>
              </p>
            </div>
            <Badge variant="outline">Subscriptions</Badge>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-2xs">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Subscribers</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{stats.totalSubscribers}</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
              <Users className="size-5" />
            </span>
          </CardContent>
        </Card>

        <Card className={cn("border-border/80 shadow-2xs", stats.liveNowCount > 0 ? "border-rose-300 bg-rose-50/40 dark:border-rose-900 dark:bg-rose-950/20" : "")}>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Live Group Calls</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{stats.liveNowCount}</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
              <Radio className={cn("size-5", stats.liveNowCount > 0 ? "animate-pulse" : "")} />
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 shadow-2xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            className="h-9 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search programs, doctor, or health topic…"
            type="search"
            value={query}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["ALL", "FREE", "PAID"] as const).map((mode) => (
            <button
              className={cn(
                "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                priceFilter === mode
                  ? "bg-emerald-700 text-white"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
              key={mode}
              onClick={() => setPriceFilter(mode)}
              type="button"
            >
              {mode === "ALL" ? "All Pricing" : mode === "FREE" ? "Free" : "Paid"}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-border" />
          {(["ALL", "ACTIVE", "DRAFT"] as const).map((st) => (
            <button
              className={cn(
                "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                statusFilter === st
                  ? "bg-[#0C2E28] text-white"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
              key={st}
              onClick={() => setStatusFilter(st)}
              type="button"
            >
              {st === "ALL" ? "All Status" : st === "ACTIVE" ? "Published" : "Draft"}
            </button>
          ))}
        </div>
      </div>

      {/* Program Card Grid */}
      {filtered.length === 0 ? (
        <Card className="border-dashed p-12 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <Video className="size-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-foreground">No matching programs found</h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
            Create your first free or paid live health program to start hosting interactive group calls with patients.
          </p>
          {canManage ? (
            <div className="mt-5">
              <Link
                className="ui-button ui-button-primary inline-flex items-center gap-1.5"
                href="/admin/healthcare/programs/create"
              >
                <Plus className="size-4" />
                Create Program
              </Link>
            </div>
          ) : null}
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((program) => {
            const isFree = program.price <= 0;
            const hasLiveNow = program.activeLiveCount > 0;
            return (
              <Card
                className="group flex flex-col overflow-hidden border-border/90 shadow-2xs transition hover:border-emerald-300 hover:shadow-md dark:hover:border-emerald-800"
                key={program.id}
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#0C2E28] via-emerald-900 to-teal-800">
                  {program.coverImageUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        alt={program.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        src={program.coverImageUrl}
                      />
                    </>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-5 text-center text-white/90">
                      <span className="flex size-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
                        <Video className="size-6" />
                      </span>
                      <span className="text-xs font-medium text-emerald-100/85">Live Group Health Program</span>
                    </div>
                  )}

                  <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        className={cn(
                          "border-0 px-2.5 py-0.5 text-[10px] font-bold uppercase shadow-sm backdrop-blur-sm",
                          program.status === "ACTIVE"
                            ? "bg-emerald-950/85 text-emerald-200"
                            : "bg-amber-950/85 text-amber-200",
                        )}
                      >
                        {program.status === "ACTIVE" ? "Published" : program.status}
                      </Badge>
                      {hasLiveNow ? (
                        <Badge className="border-0 bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                          <Radio className="mr-1 size-3 animate-pulse" />
                          LIVE
                        </Badge>
                      ) : null}
                    </div>
                    <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-extrabold text-emerald-950 shadow-sm backdrop-blur-sm">
                      {isFree ? "FREE" : `${program.currency} ${program.price.toLocaleString()}`}
                    </span>
                  </div>
                </div>

                <CardContent className="flex flex-1 flex-col gap-3 p-4">
                  <div className="space-y-1">
                    <h3 className="line-clamp-2 text-base font-bold leading-snug text-foreground">
                      {program.name}
                    </h3>
                    <p className="text-xs font-medium text-muted-foreground">
                      Lead: <span className="text-foreground/85">{program.coachName}</span> · {program.durationDays} days
                    </p>
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {program.summary || "Live group video program with doctor health advice, Q&A, and replays."}
                  </p>

                  {program.whoBenefits.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {program.whoBenefits.slice(0, 3).map((tag) => (
                        <span
                          className="rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2 py-0.5 text-[10.5px] font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                          key={tag}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="mt-auto grid grid-cols-2 gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                      <Users className="size-3.5 text-sky-600" />
                      {program.enrollmentCount} subscribers
                    </span>
                    <span className="inline-flex items-center justify-end gap-1.5 font-medium text-foreground">
                      <Calendar className="size-3.5 text-emerald-600" />
                      {program.liveSessionCount} live classes
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      className="ui-button ui-button-primary inline-flex h-9 flex-1 items-center justify-center gap-1.5 text-xs"
                      href={`/admin/healthcare/programs/${program.id}`}
                    >
                      <Settings2 className="size-3.5" />
                      Manage &amp; Live Calls
                    </Link>
                    {program.nextLiveRoomCode ? (
                      <Link
                        aria-label={`Join live call for ${program.name}`}
                        className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                        href={`/programs/live/${program.nextLiveRoomCode}`}
                      >
                        <Video className="size-3.5" />
                        {hasLiveNow ? "Join" : "Room"}
                      </Link>
                    ) : null}
                    <Link
                      aria-label={`View public page for ${program.name}`}
                      className="inline-flex size-9 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                      href={`/programs/${program.slug}`}
                      target="_blank"
                    >
                      <ExternalLink className="size-3.5" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
