import type { SVGProps } from "react";

type HolyLifeMarkProps = SVGProps<SVGSVGElement> & {
  size?: number;
  title?: string;
};

export function HolyLifeMark({
  size = 36,
  title,
  className = "",
  ...props
}: HolyLifeMarkProps) {
  return (
    <svg
      aria-hidden={title ? undefined : true}
      className={`holy-life-mark ${className}`.trim()}
      fill="none"
      focusable="false"
      height={size}
      role={title ? "img" : undefined}
      viewBox="0 0 48 48"
      width={size}
      {...props}
    >
      {title ? <title>{title}</title> : null}
      <path
        className="holy-life-mark-structure"
        d="M12 8v32M36 8v32"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="5"
      />
      <path
        className="holy-life-mark-pulse"
        d="M12 24h7l4-8 5 16 4-8h4"
        stroke="var(--holy-life-mark-accent, currentColor)"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="4.2"
      />
    </svg>
  );
}
