import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { getWebsiteBranding, getWebsiteNavigation } from "@/lib/cms/queries";

export async function PublicHeader() {
  const [navigation, branding] = await Promise.all([getWebsiteNavigation(), getWebsiteBranding()]);
  return (
    <header className="public-header">
      <div className="public-container public-nav-row">
        <Link className="public-brand" href="/">
          <span className="public-brand-mark"><Icon name="heart" size={21} /></span>
          <span><strong>{branding.name}</strong><small>{branding.tagline}</small></span>
        </Link>
        <nav className="public-nav-links" aria-label="Public navigation">
          {navigation.header.map((item) => <Link href={item.href} key={item.href}>{item.label}</Link>)}
        </nav>
        <div className="public-nav-actions">
          <Link className="public-login-link" href="/login">Sign in</Link>
          <Link className="public-primary-button" href="/register">Create account</Link>
        </div>
      </div>
    </header>
  );
}

export async function PublicFooter() {
  const [navigation, branding] = await Promise.all([getWebsiteNavigation(), getWebsiteBranding()]);
  const columns = [navigation.footer.slice(0, 5), navigation.footer.slice(5)];
  return (
    <footer className="public-footer">
      <div className="public-container public-footer-grid">
        <div className="public-footer-brand">
          <Link className="public-brand" href="/">
            <span className="public-brand-mark"><Icon name="heart" size={21} /></span>
            <span><strong>{branding.name}</strong><small>{branding.tagline}</small></span>
          </Link>
          <p>One trusted platform for healthcare, wellness learning, and healthy shopping.</p>
        </div>
        {columns.map((column, index) => (
          <div key={`footer-column-${index}`}>
            <h3>{index === 0 ? "Explore" : "Resources & legal"}</h3>
            {column.map((item) => <Link href={item.href} key={item.href}>{item.label}</Link>)}
          </div>
        ))}
        <div>
          <h3>Support</h3>
          <span>{branding.address}</span>
          <Link href={`mailto:${branding.supportEmail}`}>{branding.supportEmail}</Link>
          <Link href={`tel:${branding.supportPhone.replace(/\s/g, "")}`}>{branding.supportPhone}</Link>
          <span>{branding.hours}</span>
        </div>
      </div>
      <div className="public-container public-footer-bottom">
        <span>© {new Date().getFullYear()} {branding.name}. All rights reserved.</span>
        <div><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div>
      </div>
    </footer>
  );
}

export async function PublicShell({ children }: { children: ReactNode }) {
  return <div className="public-site"><PublicHeader /><main>{children}</main><PublicFooter /></div>;
}
