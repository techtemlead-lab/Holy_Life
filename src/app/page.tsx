import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Icon } from "@/components/ui/icon";

const departments = [
  {
    eyebrow: "Healthcare",
    title: "Doctor appointments and guided wellness care",
    description:
      "Find the right doctor, request an appointment, access prescriptions, and follow your wellness journey from one account.",
    href: "/appointment",
    cta: "Explore healthcare",
    icon: "doctor" as const,
    className: "public-department-health",
  },
  {
    eyebrow: "Learning",
    title: "Practical health courses for better daily decisions",
    description:
      "Learn from structured lessons, useful resources, and progress tracking designed for real lifestyle change.",
    href: "/courses",
    cta: "Browse courses",
    icon: "learning" as const,
    className: "public-department-learning",
  },
  {
    eyebrow: "Wellness shop",
    title: "Trusted products that support healthier routines",
    description:
      "Browse selected wellness products, place orders, and track delivery status through your Holy Life dashboard.",
    href: "/shop",
    cta: "Visit shop",
    icon: "shop" as const,
    className: "public-department-commerce",
  },
];

const trustItems = [
  { value: "3", label: "Connected departments" },
  { value: "1", label: "Unified member account" },
  { value: "24/7", label: "Dashboard access" },
  { value: "100%", label: "Permission-aware admin control" },
];

export default function HomePage() {
  return (
    <PublicShell>
      <section className="public-hero">
        <div className="public-container public-hero-grid">
          <div className="public-hero-copy">
            <span className="public-eyebrow">Health, fitness & wellness—connected</span>
            <h1>One simple place to care, learn, and live healthier.</h1>
            <p>
              Holy Life brings doctor appointments, wellness learning, and
              healthy shopping into one clear experience for every member.
            </p>
            <div className="public-hero-actions">
              <Link className="public-primary-button public-primary-button-large" href="/appointment">
                Book an appointment
                <Icon name="arrow-right" size={18} />
              </Link>
              <Link className="public-secondary-button" href="/dashboard">
                Open member dashboard
              </Link>
            </div>
            <div className="public-trust-line">
              <div className="public-trust-avatars" aria-hidden="true">
                <span>KA</span><span>NJ</span><span>FK</span>
              </div>
              <p><strong>Doctor-led care</strong><span>Clear guidance, secure records, and simple follow-up.</span></p>
            </div>
          </div>

          <div className="public-hero-visual" aria-label="Holy Life service overview">
            <div className="hero-visual-card hero-visual-main">
              <span className="hero-card-kicker">Your next appointment</span>
              <div className="hero-doctor-row">
                <div className="hero-doctor-avatar">KA</div>
                <div><strong>Dr. Kawsar Ahmed</strong><span>Wellness consultation</span></div>
              </div>
              <div className="hero-appointment-meta">
                <span><Icon name="calendar" size={17} /> Thursday, 30 July</span>
                <span><Icon name="appointment" size={17} /> 10:30 AM</span>
              </div>
              <Link href="/dashboard/healthcare/appointments">View appointment</Link>
            </div>
            <div className="hero-visual-card hero-visual-course">
              <span className="hero-floating-icon"><Icon name="learning" size={20} /></span>
              <div><strong>Course progress</strong><span>Healthy Lifestyle Foundations</span></div>
              <div className="hero-progress"><span style={{ width: "68%" }} /></div>
              <small>68% complete</small>
            </div>
            <div className="hero-visual-card hero-visual-order">
              <span className="hero-floating-icon"><Icon name="package" size={20} /></span>
              <div><strong>Order processing</strong><span>HL-2048</span></div>
              <small>Expected delivery: 31 July</small>
            </div>
            <div className="hero-orbit hero-orbit-one" />
            <div className="hero-orbit hero-orbit-two" />
          </div>
        </div>
      </section>

      <section className="public-trust-strip">
        <div className="public-container public-trust-grid">
          {trustItems.map((item) => (
            <div key={item.label}><strong>{item.value}</strong><span>{item.label}</span></div>
          ))}
        </div>
      </section>

      <section className="public-section">
        <div className="public-container">
          <div className="public-section-heading">
            <span>Everything works together</span>
            <h2>Three focused departments. One easy member journey.</h2>
            <p>Each department stays clearly separated, while your profile, notifications, and history remain connected.</p>
          </div>
          <div className="public-department-grid">
            {departments.map((department) => (
              <article className={`public-department-card ${department.className}`} key={department.title}>
                <span className="public-department-icon"><Icon name={department.icon} size={24} /></span>
                <span className="public-department-eyebrow">{department.eyebrow}</span>
                <h3>{department.title}</h3>
                <p>{department.description}</p>
                <Link href={department.href}>{department.cta}<Icon name="arrow-right" size={17} /></Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="public-section public-section-soft">
        <div className="public-container public-journey-grid">
          <div className="public-section-heading public-section-heading-left">
            <span>Designed around real tasks</span>
            <h2>Simple for members. Controlled for your team.</h2>
            <p>
              Public users get one dashboard for healthcare, courses, and shopping.
              Admins only see the departments and actions allowed by the Super Admin.
            </p>
            <Link className="public-text-link" href="/dashboard">Preview the dashboard <Icon name="arrow-right" size={17} /></Link>
          </div>
          <div className="public-journey-steps">
            <article><span>01</span><div><strong>Create one account</strong><p>Use the same profile across appointments, courses, and orders.</p></div></article>
            <article><span>02</span><div><strong>Choose what you need</strong><p>Book care, continue learning, or shop without a confusing workflow.</p></div></article>
            <article><span>03</span><div><strong>Track everything clearly</strong><p>See upcoming tasks, current progress, payments, and notifications together.</p></div></article>
          </div>
        </div>
      </section>

      <section className="public-cta-section">
        <div className="public-container public-cta-card">
          <div><span>Start your Holy Life journey</span><h2>Better health starts with one clear next step.</h2></div>
          <div className="public-hero-actions">
            <Link className="public-primary-button public-primary-button-light" href="/appointment">Book appointment</Link>
            <Link className="public-secondary-button public-secondary-button-dark" href="/courses">Explore courses</Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
