// design-sync shim for `next/image` — renders a plain <img>, translating the
// `fill` layout into the absolute positioning the real component applies.
//
// Public assets referenced by absolute path (`/logos/…`) don't exist at the
// design project root, so the handful the components ship with are inlined as
// data URIs by esbuild's `.png` loader. Aliased in tsconfig.sync.json.
import * as React from "react";
import daeLogoFull from "../../public/logos/dae-logo-full.png";
import daeLogoWhite from "../../public/logos/dae-logo-white.png";
import daeLogoSm from "../../public/logos/dae-logo-sm.png";

const PUBLIC_ASSETS: Record<string, string> = {
  "/logos/dae-logo-full.png": daeLogoFull,
  "/logos/dae-logo-white.png": daeLogoWhite,
  "/logos/dae-logo-sm.png": daeLogoSm,
};

type ImageProps = Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string | { src: string };
  fill?: boolean;
  priority?: boolean;
  quality?: number;
  unoptimized?: boolean;
  placeholder?: string;
  blurDataURL?: string;
  loader?: unknown;
  sizes?: string;
};

export default function Image({
  src,
  fill,
  priority: _priority,
  quality: _quality,
  unoptimized: _unoptimized,
  placeholder: _placeholder,
  blurDataURL: _blurDataURL,
  loader: _loader,
  style,
  alt = "",
  ...rest
}: ImageProps) {
  const raw = typeof src === "string" ? src : src?.src;
  const resolved = PUBLIC_ASSETS[raw] ?? raw;
  const fillStyle: React.CSSProperties = fill
    ? { position: "absolute", inset: 0, width: "100%", height: "100%" }
    : {};
  return <img src={resolved} alt={alt} style={{ ...fillStyle, ...style }} {...rest} />;
}
