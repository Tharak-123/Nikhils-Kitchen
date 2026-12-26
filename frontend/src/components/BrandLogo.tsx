import { useState, type ImgHTMLAttributes } from "react";
import { BRAND_LOGO_FALLBACK, BRAND_LOGO_PRIMARY, BRAND_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

/** Renders 104075.png when present in public/, falling back cleanly to the matching crimson SVG badge. */
export default function BrandLogo({
  alt = BRAND_NAME,
  className,
  ...rest
}: ImgHTMLAttributes<HTMLImageElement>) {
  const [src, setSrc] = useState(BRAND_LOGO_PRIMARY);

  return (
    <img
      src={src}
      alt={alt}
      onError={() => {
        if (src !== BRAND_LOGO_FALLBACK) setSrc(BRAND_LOGO_FALLBACK);
      }}
      className={cn("bg-[#9B1C1F] object-contain", className)}
      {...rest}
    />
  );
}
