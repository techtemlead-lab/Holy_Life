import type { ImgHTMLAttributes } from "react";

type HolyLifeMarkProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "alt" | "height" | "src" | "width"> & {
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
    <img
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      className={`holy-life-mark ${className}`.trim()}
      decoding="async"
      draggable={false}
      height={size}
      src="/holy-life-logo-hd.png"
      title={title}
      width={size}
      {...props}
    />
  );
}
