import { ShieldCheck, Stethoscope, UserRound } from "lucide-react";
import { appOrigin } from "@/lib/auth/config";
import { adminAppOrigin, doctorAppOrigin, userAppOrigin } from "@/lib/auth/hosts";
import { cn } from "@/lib/utils";

export type PortalSwitcherActive = "user" | "doctor" | "admin";

export function AuthPortalSwitcher({
  active,
  locale,
}: {
  active: PortalSwitcherActive;
  locale: "en" | "bn";
}) {
  const isBn = locale === "bn";
  const primary = appOrigin();
  const userOrigin = userAppOrigin();
  const doctorOrigin = doctorAppOrigin();
  const adminOrigin = adminAppOrigin();

  const items: Array<{
    key: PortalSwitcherActive;
    label: string;
    href: string;
    icon: typeof UserRound;
    activeClass: string;
  }> = [
    {
      key: "user",
      label: isBn ? "সদস্য" : "User",
      href: userOrigin !== primary ? `${userOrigin}/login` : "/login",
      icon: UserRound,
      activeClass:
        "bg-[#0e5849] text-white shadow-[0_1px_2px_rgba(14,88,73,0.35),0_1px_0_rgba(255,255,255,0.2)_inset] dark:bg-emerald-600",
    },
    {
      key: "doctor",
      label: isBn ? "ডাক্তার" : "Doctor",
      href: doctorOrigin !== primary ? `${doctorOrigin}/login` : "/doctor-login",
      icon: Stethoscope,
      activeClass:
        "bg-[#0369a1] text-white shadow-[0_1px_2px_rgba(3,105,161,0.35),0_1px_0_rgba(255,255,255,0.2)_inset] dark:bg-sky-600",
    },
    {
      key: "admin",
      label: isBn ? "অ্যাডমিন" : "Admin",
      href: adminOrigin !== primary ? `${adminOrigin}/login` : "/admin-login",
      icon: ShieldCheck,
      activeClass:
        "bg-[#1e1b4b] text-white shadow-[0_1px_2px_rgba(30,27,75,0.4),0_1px_0_rgba(255,255,255,0.18)_inset] dark:bg-indigo-600",
    },
  ];

  return (
    <nav
      aria-label={isBn ? "সাইন-ইন পোর্টাল নির্বাচন করুন" : "Select sign-in portal"}
      className="mx-auto grid w-full max-w-[340px] grid-cols-3 gap-1 rounded-full border border-zinc-200/90 bg-white/90 p-1 shadow-[0_4px_16px_-6px_rgba(0,0,0,0.12)] backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/90"
    >
      {items.map((item) => {
        const ItemIcon = item.icon;
        const isActive = item.key === active;
        return (
          <a
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex h-8.5 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all duration-150",
              isActive
                ? item.activeClass
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
            )}
            href={item.href}
            key={item.key}
          >
            <ItemIcon className="size-3.5 shrink-0" />
            <span className="truncate">{item.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
