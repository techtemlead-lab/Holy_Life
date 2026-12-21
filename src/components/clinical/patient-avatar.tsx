type AvatarTone = "emerald" | "teal" | "sky" | "indigo" | "amber" | "rose";
type AvatarSize = "sm" | "md" | "lg";

const AVATAR_TONES: readonly AvatarTone[] = [
  "emerald",
  "teal",
  "sky",
  "indigo",
  "amber",
  "rose",
];

function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "PT";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function pickTone(seed: string): AvatarTone {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length] ?? "emerald";
}

export function PatientAvatar({
  name,
  patientCode,
  photoUrl,
  gender,
  linked = false,
  size = "md",
  className,
}: {
  name: string;
  patientCode?: string | null;
  photoUrl?: string | null;
  gender?: string | null;
  linked?: boolean;
  size?: AvatarSize;
  className?: string;
}) {
  const tone = pickTone((patientCode || name || "patient").toUpperCase());
  const initials = computeInitials(name);
  const classes = [
    "patient-avatar",
    `patient-avatar-${size}`,
    photoUrl ? "has-photo" : `patient-avatar-tone-${tone}`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      className={classes}
      data-gender={gender ?? undefined}
      title={photoUrl ? name : `${name} (${patientCode || "Patient"})`}
    >
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={name}
          className="patient-avatar-img"
          decoding="async"
          loading="lazy"
          src={photoUrl}
        />
      ) : (
        <>
          <svg
            aria-hidden="true"
            className="patient-avatar-silhouette"
            fill="none"
            viewBox="0 0 48 48"
          >
            <circle cx="24" cy="18" fill="currentColor" opacity="0.22" r="8" />
            <path
              d="M9 44c1.2-8.2 7.2-13 15-13s13.8 4.8 15 13"
              fill="currentColor"
              opacity="0.18"
            />
          </svg>
          <span className="patient-avatar-initials">{initials}</span>
        </>
      )}
      {linked ? (
        <span
          aria-label="Linked patient portal account"
          className="patient-avatar-linked-dot"
          title="Linked patient portal account"
        />
      ) : null}
    </span>
  );
}
