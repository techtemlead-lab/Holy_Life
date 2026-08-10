import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";

const quickActions: Array<{
  href: string;
  icon: IconName;
  eyebrow: string;
  title: string;
  description: string;
  tone: string;
}> = [
  {
    href: "/appointment",
    icon: "appointment",
    eyebrow: "Healthcare",
    title: "Book a doctor",
    description: "Choose a professional, request a time, and track the visit from one account.",
    tone: "health",
  },
  {
    href: "/courses",
    icon: "learning",
    eyebrow: "Learning",
    title: "Continue learning",
    description: "Build practical health knowledge through structured Holy Life courses.",
    tone: "learning",
  },
  {
    href: "/shop",
    icon: "shop",
    eyebrow: "Wellness shop",
    title: "Shop healthier",
    description: "Explore selected wellness products and keep orders connected to your profile.",
    tone: "commerce",
  },
  {
    href: "/dashboard",
    icon: "dashboard",
    eyebrow: "My Holy Life",
    title: "Open my dashboard",
    description: "See appointments, courses, orders, payments, notifications, and account activity.",
    tone: "dashboard",
  },
];

const confidenceItems: Array<{ icon: IconName; title: string; description: string }> = [
  { icon: "doctor", title: "Doctor-led care", description: "Healthcare workflows stay connected to professional guidance and clinical records." },
  { icon: "shield", title: "Permission-aware privacy", description: "Role and record-level access keep sensitive areas available only to the right people." },
  { icon: "bell", title: "One notification center", description: "Important updates from healthcare, learning, shopping, and payments stay together." },
  { icon: "profile", title: "One member identity", description: "Use one profile across every Holy Life department instead of managing separate accounts." },
];

export function HomeExperience() {
  return (
    <>
      <section className="home-quick-section" aria-labelledby="home-quick-title">
        <div className="public-container">
          <div className="home-section-heading">
            <div>
              <span>Quick access</span>
              <h2 id="home-quick-title">What would you like to do today?</h2>
            </div>
            <p>Go directly to the Holy Life service you need. Every journey stays connected through one secure member account.</p>
          </div>

          <div className="home-quick-grid">
            {quickActions.map((item) => (
              <Link className={`home-quick-card home-tone-${item.tone}`} href={item.href} key={item.href}>
                <span className="home-quick-icon"><Icon name={item.icon} size={23} /></span>
                <span className="home-quick-copy">
                  <small>{item.eyebrow}</small>
                  <strong>{item.title}</strong>
                  <span>{item.description}</span>
                </span>
                <span className="home-quick-arrow"><Icon name="arrow-right" size={18} /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="home-confidence-section" aria-labelledby="home-confidence-title">
        <div className="public-container home-confidence-grid">
          <div className="home-confidence-copy">
            <span className="public-eyebrow">Built around your full journey</span>
            <h2 id="home-confidence-title">One account. Three departments. A much clearer health experience.</h2>
            <p>Holy Life keeps healthcare, learning, and shopping focused while connecting the information you actually need in one member experience.</p>
            <div className="home-confidence-actions">
              <Link className="public-primary-button" href="/register">Create my account <Icon name="arrow-right" size={17} /></Link>
              <Link className="public-secondary-button" href="/about">Why Holy Life</Link>
            </div>
          </div>

          <div className="home-confidence-board">
            <div className="home-board-head">
              <div>
                <small>My Holy Life</small>
                <strong>Your health activity at a glance</strong>
              </div>
              <span><Icon name="heart" size={21} /></span>
            </div>
            <div className="home-board-list">
              {confidenceItems.map((item) => (
                <article key={item.title}>
                  <span><Icon name={item.icon} size={19} /></span>
                  <div><strong>{item.title}</strong><p>{item.description}</p></div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
