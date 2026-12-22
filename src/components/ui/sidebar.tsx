import * as React from "react";
import { cn } from "@/lib/utils";

export type SidebarSurface = "dashboard" | "admin" | "super-admin";

export interface SidebarProps extends React.HTMLAttributes<HTMLElement> {
  surface: SidebarSurface;
}

/**
 * Unified shadcn/ui sidebar container shared across Super Admin, Doctor/Admin, and Patient dashboards.
 */
export function Sidebar({
  className,
  surface,
  children,
  onClick,
  ...props
}: SidebarProps) {
  return (
    <aside
      className={cn("panel-sidebar shadcn-sidebar", className)}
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
      className={cn("sidebar-brand-row", className)}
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
      className={cn("sidebar-navigation", className)}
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
      className={cn("sidebar-group flex flex-col gap-1", className)}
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
        "sidebar-group-label px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground select-none",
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
      className={cn("sidebar-footer", className)}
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
      className={cn("mx-2 my-1 h-px bg-border", className)}
      data-slot="sidebar-separator"
      {...props}
    />
  );
}

const SURFACE_DOT_CLASS: Record<SidebarSurface, string> = {
  dashboard: "bg-emerald-500",
  admin: "bg-teal-600 dark:bg-teal-400",
  "super-admin": "bg-zinc-900 dark:bg-zinc-100",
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
    <small className={cn("inline-flex items-center gap-1.5", className)}>
      <span
        aria-hidden="true"
        className={cn("inline-block size-1.5 rounded-full shrink-0", SURFACE_DOT_CLASS[surface])}
      />
      <span>{label}</span>
    </small>
  );
}
