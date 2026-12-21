import Image, { type ImageProps } from "next/image";

type HolyLifeMarkProps = Omit<ImageProps, "alt" | "height" | "src" | "width"> & {
  size?: number;
  title?: string;
};

export function HolyLifeMark({
  size = 36,
  title,
  className = "",
  loading = "eager",
  ...props
}: HolyLifeMarkProps) {
  return (
    <Image
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      className={`holy-life-mark ${className}`.trim()}
      decoding="async"
      draggable={false}
      height={size}
      loading={loading}
      src="/holy-life-logo-hd.png"
      title={title}
      width={size}
      {...props}
    />
  );
}
