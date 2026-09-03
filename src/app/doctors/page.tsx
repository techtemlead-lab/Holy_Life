import { permanentRedirect } from "next/navigation";

export default function LegacyDoctorsPage() {
  permanentRedirect("/our-expertise");
}
