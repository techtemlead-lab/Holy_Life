import { permanentRedirect } from "next/navigation";

export default async function LegacyDoctorProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  permanentRedirect(`/our-expertise/${encodeURIComponent(slug)}`);
}
