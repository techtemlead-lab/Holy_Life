import Image, { type ImageProps } from "next/image";

type HolyLifeMarkProps = Omit<ImageProps, "alt" | "height" | "src" | "width"> & {
  size?: number;
  title?: string;
  src?: string | null;
};

export function HolyLifeMark({
  size = 36,
  title,
  src,
  className = "",
  loading = "eager",
  ...props
}: HolyLifeMarkProps) {
  const normalizedSrc = src?.trim() || "/holy-life-logo-hd.png";
  if (normalizedSrc !== "/holy-life-logo-hd.png") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        alt={title ?? ""}
        aria-hidden={title ? undefined : true}
        className={`holy-life-mark object-contain ${className}`.trim()}
        decoding="async"
        draggable={false}
        height={size}
        loading={loading}
        src={normalizedSrc}
        style={{ width: size, height: size }}
        title={title}
        width={size}
      />
    );
  }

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
