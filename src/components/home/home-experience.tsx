import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";
import { uiText, type UiTextKey } from "@/lib/i18n/dictionary";
import { getUiPreferences } from "@/lib/i18n/server";

const quickActions: Array<{
  href: string;
  icon: IconName;
  title: UiTextKey;
  tone: string;
}> = [
  { href: "/appointment", icon: "appointment", title: "home.healthTitle", tone: "health" },
  { href: "/courses", icon: "learning", title: "home.learningTitle", tone: "learning" },
  { href: "/shop", icon: "shop", title: "home.shopTitle", tone: "commerce" },
  { href: "/dashboard", icon: "dashboard", title: "home.dashboardTitle", tone: "dashboard" },
];


export async function HomeExperience() {
  const { locale } = await getUiPreferences();
  return (
    <>
      <section className="home-quick-section" aria-labelledby="home-quick-title">
        <div className="public-container">
          <div className="home-section-heading">
            <div>
              <h2 id="home-quick-title">{uiText(locale, "home.quickTitle")}</h2>
            </div>
          </div>

          <div className="home-quick-grid">
            {quickActions.map((item) => (
              <Link className={`home-quick-card home-tone-${item.tone}`} href={item.href} key={item.href}>
                <span className="home-quick-icon"><Icon name={item.icon} size={23} /></span>
                <span className="home-quick-copy">
                  <strong>{uiText(locale, item.title)}</strong>
                </span>
                <span className="home-quick-arrow"><Icon name="arrow-right" size={18} /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

    </>
  );
}
