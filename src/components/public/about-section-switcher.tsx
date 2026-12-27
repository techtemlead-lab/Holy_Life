import {
  Activity,
  Award,
  ClipboardList,
  Globe,
  HeartPulse,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
} from "lucide-react";
import type { AboutIconKey } from "@/lib/cms/site-content";

export function AboutFeatureIcon({
  name,
  className = "size-5",
}: {
  name: AboutIconKey;
  className?: string;
}) {
  switch (name) {
    case "shield":
      return <ShieldCheck aria-hidden="true" className={className} />;
    case "heart":
      return <HeartPulse aria-hidden="true" className={className} />;
    case "activity":
      return <Activity aria-hidden="true" className={className} />;
    case "doctor":
      return <Stethoscope aria-hidden="true" className={className} />;
    case "users":
      return <Users aria-hidden="true" className={className} />;
    case "award":
      return <Award aria-hidden="true" className={className} />;
    case "sparkles":
      return <Sparkles aria-hidden="true" className={className} />;
    case "stethoscope":
      return <Stethoscope aria-hidden="true" className={className} />;
    case "clipboard":
      return <ClipboardList aria-hidden="true" className={className} />;
    case "globe":
      return <Globe aria-hidden="true" className={className} />;
    default:
      return <ShieldCheck aria-hidden="true" className={className} />;
  }
}
