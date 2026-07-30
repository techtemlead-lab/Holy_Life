import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

const publicLinks = [
  { href: "/", label: "Home" },
  { href: "/appointment", label: "Doctors & appointment" },
  { href: "/courses", label: "Courses" },
  { href: "/shop", label: "Shop" },
];

export function PublicHeader() {
  return (
    <header className="public-header">
      <div className="public-container public-nav-row">
        <Link className="public-brand" href="/">
          <span className="public-brand-mark">
            <Icon name="heart" size={21} />
          </span>
          <span>
            <strong>Holy Life</strong>
            <small>Live Healthy, Stay Fit</small>
          </span>
        </Link>

        <nav className="public-nav-links" aria-label="Public navigation">
          {publicLinks.map((item) => (
            <Link href={item.href} key={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="public-nav-actions">
          <Link className="public-login-link" href="/login">
            Sign in
          </Link>
          <Link className="public-primary-button" href="/register">
            Create account
          </Link>
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-container public-footer-grid">
        <div className="public-footer-brand">
          <Link className="public-brand" href="/">
            <span className="public-brand-mark">
              <Icon name="heart" size={21} />
            </span>
            <span>
              <strong>Holy Life</strong>
              <small>Live Healthy, Stay Fit</small>
            </span>
          </Link>
          <p>
            One trusted platform for healthcare, wellness learning, and healthy
            shopping.
          </p>
        </div>
        <div>
          <h3>Healthcare</h3>
          <Link href="/appointment">Find a doctor</Link>
          <Link href="/appointment">Book appointment</Link>
          <Link href="/dashboard/healthcare/appointments">My appointments</Link>
        </div>
        <div>
          <h3>Explore</h3>
          <Link href="/courses">Health courses</Link>
          <Link href="/shop">Wellness shop</Link>
          <Link href="/dashboard">My dashboard</Link>
        </div>
        <div>
          <h3>Support</h3>
          <span>Rangpur, Bangladesh</span>
          <span>support@holylife.example</span>
          <span>Every day, 8:00 AM–10:00 PM</span>
        </div>
      </div>
      <div className="public-container public-footer-bottom">
        <span>© 2026 Holy Life. All rights reserved.</span>
        <div>
          <Link href="#">Privacy</Link>
          <Link href="#">Terms</Link>
        </div>
      </div>
    </footer>
  );
}

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="public-site">
      <PublicHeader />
      <main>{children}</main>
      <PublicFooter />
    </div>
  );
}
