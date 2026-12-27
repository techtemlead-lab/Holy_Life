"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ExternalLink } from "lucide-react";

export type PublicNavChildItem = {
  id?: string;
  href: string;
  label: string;
  description?: string;
  openInNewTab?: boolean;
};

type PublicNavItem = {
  id?: string;
  href: string;
  label: string;
  openInNewTab?: boolean;
  children?: PublicNavChildItem[];
};

const emptySubscribe = () => () => {};

function isActivePath(pathname: string, href: string) {
  if (href.startsWith("https://")) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function isGroupActive(pathname: string, item: PublicNavItem) {
  if (isActivePath(pathname, item.href)) return true;
  if (item.href === "/about" && pathname === "/meet-our-founder") return true;
  return Boolean(item.children?.some((child) => isActivePath(pathname, child.href)));
}

function DesktopDropdownItem({
  item,
  pathname,
}: {
  item: PublicNavItem;
  pathname: string;
}) {
  const active = isGroupActive(pathname, item);
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [openState, setOpenState] = useState<{ open: boolean; pathname: string }>({
    open: false,
    pathname,
  });
  const [coords, setCoords] = useState<{ top: number; left: number; minWidth: number }>({
    top: 64,
    left: 16,
    minWidth: 264,
  });

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const isOpen = openState.open && openState.pathname === pathname;

  const updatePosition = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const desiredWidth = 284;
    const margin = 12;
    const rawLeft = rect.left + rect.width / 2 - desiredWidth / 2;
    const clampedLeft = Math.max(
      margin,
      Math.min(rawLeft, window.innerWidth - desiredWidth - margin),
    );
    setCoords({
      top: rect.bottom + 8,
      left: clampedLeft,
      minWidth: desiredWidth,
    });
  };

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openMenu = () => {
    clearCloseTimer();
    updatePosition();
    setOpenState({ open: true, pathname });
  };

  const closeMenu = () => {
    clearCloseTimer();
    setOpenState({ open: false, pathname });
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpenState((current) => ({ ...current, open: false }));
    }, 150);
  };

  const toggleMenu = () => {
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  };

  useEffect(() => {
    return () => {
      clearCloseTimer();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      setOpenState((current) => ({ ...current, open: false }));
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenState((current) => ({ ...current, open: false }));
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [isOpen]);

  const className = active
    ? "inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1.5 text-[13px] font-semibold text-[#0e5849] transition-colors 2xl:px-3.5 2xl:text-[13.5px] dark:bg-emerald-950/60 dark:text-emerald-300"
    : "inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 2xl:px-3.5 2xl:text-[13.5px] dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white";

  const panel = mounted && isOpen
    ? createPortal(
        <div
          aria-label={item.label}
          className="fixed z-[90] overflow-hidden rounded-2xl border border-border/90 bg-popover p-2 text-popover-foreground shadow-xl ring-1 ring-black/5 dark:ring-white/10"
          id={menuId}
          onMouseEnter={clearCloseTimer}
          onMouseLeave={scheduleClose}
          ref={panelRef}
          role="menu"
          style={{
            top: coords.top,
            left: coords.left,
            width: coords.minWidth,
          }}
        >
          <div className="flex flex-col gap-1">
            {item.children?.map((child, childIndex) => {
              const childActive =
                isActivePath(pathname, child.href) ||
                (child.href === "/about-dr-kawsar-ahmed" && pathname === "/meet-our-founder");
              const isExternal = Boolean(child.openInNewTab || child.href.startsWith("https://"));
              const itemClasses = childActive
                ? "group flex items-start gap-3 rounded-xl bg-emerald-50/90 px-3 py-2.5 text-left transition-colors dark:bg-emerald-950/60"
                : "group flex items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted/80";

              const inner = (
                <>
                  <span
                    className={
                      childActive
                        ? "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-[#0e5849] font-mono text-[10px] font-bold text-white"
                        : "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border border-border bg-background font-mono text-[10px] font-bold text-muted-foreground transition-colors group-hover:border-emerald-300 group-hover:text-[#0e5849] dark:group-hover:border-emerald-800 dark:group-hover:text-emerald-300"
                    }
                  >
                    {String(childIndex + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={
                        childActive
                          ? "flex items-center gap-1 text-[13px] font-semibold text-[#0e5849] dark:text-emerald-300"
                          : "flex items-center gap-1 text-[13px] font-semibold text-foreground"
                      }
                    >
                      <span className="truncate">{child.label}</span>
                      {isExternal ? (
                        <ExternalLink aria-hidden="true" className="size-3 shrink-0 opacity-70" />
                      ) : null}
                    </span>
                    {child.description ? (
                      <span className="mt-0.5 block text-[11.5px] leading-snug text-muted-foreground">
                        {child.description}
                      </span>
                    ) : null}
                  </span>
                </>
              );

              const childKey = child.id ?? `${child.href}-${childIndex}`;

              if (isExternal) {
                return (
                  <a
                    className={itemClasses}
                    href={child.href}
                    key={childKey}
                    onClick={closeMenu}
                    rel="noopener noreferrer"
                    role="menuitem"
                    target="_blank"
                  >
                    {inner}
                  </a>
                );
              }

              return (
                <Link
                  aria-current={childActive ? "page" : undefined}
                  className={itemClasses}
                  href={child.href}
                  key={childKey}
                  onClick={closeMenu}
                  role="menuitem"
                >
                  {inner}
                </Link>
              );
            })}
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={openMenu}
      onMouseLeave={scheduleClose}
    >
      <button
        aria-controls={menuId}
        aria-current={active ? "page" : undefined}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className={className}
        onClick={toggleMenu}
        ref={triggerRef}
        type="button"
      >
        <span>{item.label}</span>
        <ChevronDown
          aria-hidden="true"
          className={`size-3.5 shrink-0 opacity-75 transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>
      {panel}
    </div>
  );
}

export function PublicDesktopNav({ navigation }: { navigation: PublicNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-0.5" aria-label="Public navigation">
      {navigation.map((item, index) => {
        const key = item.id ?? `${item.href}-${index}`;
        if (item.children && item.children.length > 0) {
          return <DesktopDropdownItem item={item} key={key} pathname={pathname} />;
        }

        const active = isActivePath(pathname, item.href);
        const isExternal = Boolean(item.openInNewTab || item.href.startsWith("https://"));
        const className = active
          ? "inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1.5 text-[13px] font-semibold text-[#0e5849] transition-colors 2xl:px-3.5 2xl:text-[13.5px] dark:bg-emerald-950/60 dark:text-emerald-300"
          : "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 2xl:px-3.5 2xl:text-[13.5px] dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white";

        if (isExternal) {
          return (
            <a
              className={className}
              href={item.href}
              key={key}
              rel="noopener noreferrer"
              target="_blank"
            >
              <span>{item.label}</span>
              <ExternalLink aria-hidden="true" className="size-3 shrink-0 opacity-70" />
            </a>
          );
        }

        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={className}
            href={item.href}
            key={key}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
