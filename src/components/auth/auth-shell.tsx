import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="auth-page">
      <div className="auth-grid">
        <section className="auth-brand-panel">
          <Link className="public-brand auth-brand" href="/">
            <span className="public-brand-mark"><Icon name="heart" size={21} /></span>
            <span><strong>Holy Life</strong><small>Live Healthy, Stay Fit</small></span>
          </Link>
          <div className="auth-brand-copy">
            <span className="auth-eyebrow">One secure account</span>
            <h1>Healthcare, courses, and shopping—connected clearly.</h1>
            <p>Your profile and history stay together while each department remains easy to understand.</p>
          </div>
          <div className="auth-feature-list">
            <div><Icon name="shield" size={18} /><span>Secure session and account protection</span></div>
            <div><Icon name="appointment" size={18} /><span>Appointments and health records</span></div>
            <div><Icon name="learning" size={18} /><span>Course progress and resources</span></div>
            <div><Icon name="package" size={18} /><span>Orders, payments, and delivery status</span></div>
          </div>
        </section>

        <section className="auth-form-panel">
          <div className="auth-card">
            <div className="auth-card-heading">
              <span>{eyebrow}</span>
              <h2>{title}</h2>
              <p>{description}</p>
            </div>
            {children}
            {footer ? <div className="auth-card-footer">{footer}</div> : null}
          </div>
          <Link className="auth-back-link" href="/"><Icon name="arrow-left" size={16} /> Back to public website</Link>
        </section>
      </div>
    </main>
  );
}

export function AuthAlert({ type, children }: { type: "error" | "success" | "info"; children: ReactNode }) {
  return <div className={`auth-alert auth-alert-${type}`} role={type === "error" ? "alert" : "status"}>{children}</div>;
}

export function PasswordRequirements() {
  return <p className="auth-field-help">Use at least 12 characters with uppercase, lowercase, and a number.</p>;
}
