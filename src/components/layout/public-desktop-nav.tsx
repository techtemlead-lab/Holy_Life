"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink } from "lucide-react";

type PublicNavItem = {
  id?: string;
  href: string;
  label: string;
  openInNewTab?: boolean;
};

function isActivePath(pathname: string, href: string) {
  if (href.startsWith("https://")) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function PublicDesktopNav({ navigation }: { navigation: PublicNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-0.5" aria-label="Public navigation">
      {navigation.map((item, index) => {
        const active = isActivePath(pathname, item.href);
        const isExternal = Boolean(item.openInNewTab || item.href.startsWith("https://"));
        const className = active
          ? "inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1.5 text-[13px] font-semibold text-[#0e5849] transition-colors 2xl:px-3.5 2xl:text-[13.5px] dark:bg-emerald-950/60 dark:text-emerald-300"
          : "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 2xl:px-3.5 2xl:text-[13.5px] dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white";
        const key = item.id ?? `${item.href}-${index}`;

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
