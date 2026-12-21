"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type PublicNavItem = {
  href: string;
  label: string;
};

function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function PublicDesktopNav({ navigation }: { navigation: PublicNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="public-nav-links flex items-center gap-1" aria-label="Public navigation">
      {navigation.map((item) => {
        const active = isActivePath(pathname, item.href);

        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={active ? "is-active" : undefined}
            href={item.href}
            key={item.href}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
