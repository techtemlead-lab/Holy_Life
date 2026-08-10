"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";

type PublicNavItem = {
  href: string;
  label: string;
};

export function PublicMobileMenu({
  navigation,
  accountHref,
  signedIn,
  userName,
}: {
  navigation: PublicNavItem[];
  accountHref: string;
  signedIn: boolean;
  userName?: string;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="public-mobile-menu-wrap">
      <button
        aria-controls="public-mobile-drawer"
        aria-expanded={open}
        aria-label={open ? "Close navigation" : "Open navigation"}
        className="public-mobile-menu-button"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <Icon name={open ? "close" : "menu"} size={22} />
      </button>

      <button
        aria-label="Close navigation"
        className={`public-mobile-backdrop ${open ? "is-visible" : ""}`}
        onClick={close}
        type="button"
      />

      <aside
        aria-hidden={!open}
        className={`public-mobile-drawer ${open ? "is-open" : ""}`}
        id="public-mobile-drawer"
      >
        <div className="public-mobile-drawer-head">
          <div>
            <span>Holy Life</span>
            <strong>Explore the platform</strong>
          </div>
          <button aria-label="Close navigation" className="icon-button" onClick={close} type="button">
            <Icon name="close" size={21} />
          </button>
        </div>

        <nav className="public-mobile-links" aria-label="Mobile public navigation">
          {navigation.map((item) => (
            <Link href={item.href} key={item.href} onClick={close}>
              <span>{item.label}</span>
              <Icon name="chevron-right" size={17} />
            </Link>
          ))}
        </nav>

        <div className="public-mobile-account">
          {signedIn ? (
            <Link className="public-mobile-account-card" href={accountHref} onClick={close}>
              <span className="public-account-avatar" aria-hidden="true">
                {(userName ?? "H").trim().charAt(0).toUpperCase()}
              </span>
              <span>
                <small>Signed in as</small>
                <strong>{userName ?? "Holy Life member"}</strong>
              </span>
              <Icon name="chevron-right" size={18} />
            </Link>
          ) : (
            <div className="public-mobile-auth-actions">
              <Link className="public-secondary-button" href="/login" onClick={close}>Sign in</Link>
              <Link className="public-primary-button" href="/register" onClick={close}>Create account</Link>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
