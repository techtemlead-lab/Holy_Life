import * as React from "react";
import { cn } from "@/lib/utils";

export type SidebarSurface = "dashboard" | "admin" | "super-admin";

export interface SidebarProps extends React.HTMLAttributes<HTMLElement> {
  surface: SidebarSurface;
  compact?: boolean;
  mobileOpen?: boolean;
}

/**
 * Unified shadcn/ui sidebar container shared across Super Admin, Doctor/Admin, and Patient dashboards.
 */
export function Sidebar({
  className,
  surface,
  compact = false,
  mobileOpen = false,
  children,
  onClick,
  ...props
}: SidebarProps) {
  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-[276px] shrink-0 flex-col border-r border-zinc-800/80 bg-[#0c1117] text-zinc-100 transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        compact ? "lg:w-[76px]" : "lg:w-[276px]",
        className,
      )}
      data-compact={compact ? "true" : undefined}
      data-shadcn-sidebar="true"
      data-surface={surface}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(event);
      }}
      {...props}
    >
      {children}
    </aside>
  );
}

/**
 * Sticky top brand header inside the shadcn/ui sidebar.
 */
export function SidebarHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex h-[68px] shrink-0 items-center justify-between gap-2 border-b border-zinc-800/80 px-4",
        className,
      )}
      data-slot="sidebar-header"
      {...props}
    />
  );
}

/**
 * Scrollable navigation region inside the shadcn/ui sidebar.
 */
export function SidebarContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLElement>) {
  return (
    <nav
      className={cn(
        "flex-1 overflow-y-auto px-3 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
      data-slot="sidebar-content"
      {...props}
    />
  );
}

/**
 * Logical grouping container for sidebar navigation items.
 */
export function SidebarGroup({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col gap-1", className)}
      data-slot="sidebar-group"
      {...props}
    />
  );
}

/**
 * Subtle uppercase section label matching shadcn sidebar-07 styling.
 */
export function SidebarGroupLabel({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "px-2.5 pb-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400 select-none",
        className,
      )}
      data-slot="sidebar-group-label"
      {...props}
    />
  );
}

/**
 * Sticky bottom user card wrapper inside the shadcn/ui sidebar.
 */
export function SidebarFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("shrink-0 border-t border-zinc-800/80 p-3", className)}
      data-slot="sidebar-footer"
      {...props}
    />
  );
}

/**
 * Subtle hairline divider inside the sidebar.
 */
export function SidebarSeparator({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("mx-2 my-1 h-px bg-zinc-800", className)}
      data-slot="sidebar-separator"
      {...props}
    />
  );
}

const SURFACE_DOT_CLASS: Record<SidebarSurface, string> = {
  dashboard: "bg-emerald-400",
  admin: "bg-teal-400",
  "super-admin": "bg-zinc-100",
};

/**
 * Minimal surface status badge displayed beneath the brand title.
 */
export function SidebarSurfaceBadge({
  surface,
  label,
  className,
}: {
  surface: SidebarSurface;
  label: string;
  className?: string;
}) {
  return (
    <small className={cn("inline-flex items-center gap-1.5 text-[12px] text-zinc-400", className)}>
      <span
        aria-hidden="true"
        className={cn("inline-block size-1.5 rounded-full shrink-0", SURFACE_DOT_CLASS[surface])}
      />
      <span>{label}</span>
    </small>
  );
}
