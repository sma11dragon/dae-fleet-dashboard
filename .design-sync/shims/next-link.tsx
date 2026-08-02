// design-sync shim for `next/link` — renders a plain anchor that swallows the
// click, so preview cards never try to navigate. Aliased in tsconfig.sync.json.
import * as React from "react";

type LinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string | { pathname?: string };
  prefetch?: boolean | null;
  replace?: boolean;
  scroll?: boolean;
  shallow?: boolean;
  locale?: string | false;
  passHref?: boolean;
  legacyBehavior?: boolean;
};

const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  {
    href,
    prefetch: _prefetch,
    replace: _replace,
    scroll: _scroll,
    shallow: _shallow,
    locale: _locale,
    passHref: _passHref,
    legacyBehavior: _legacyBehavior,
    onClick,
    children,
    ...rest
  },
  ref,
) {
  const resolved = typeof href === "string" ? href : (href?.pathname ?? "#");
  return (
    <a
      ref={ref}
      href={resolved}
      {...rest}
      onClick={(e) => {
        e.preventDefault();
        onClick?.(e);
      }}
    >
      {children}
    </a>
  );
});

export default Link;
