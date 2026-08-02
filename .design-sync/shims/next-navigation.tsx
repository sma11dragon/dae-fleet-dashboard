// design-sync shim for `next/navigation`.
//
// Preview cards and the designs the claude.ai/design agent builds render
// outside a Next.js app router, where the real hooks throw ("invariant expected
// app router to be mounted"). Aliased in `.design-sync/tsconfig.sync.json`.
//
// Behaviour is deliberately inert: navigation is a no-op, the pathname is a
// static value a preview can set with <PreviewRouteProvider pathname="…">.
import * as React from "react";

const PreviewRouteContext = React.createContext<string>("/fleet");

/** Sets the pathname `usePathname()` returns inside a preview. */
export function PreviewRouteProvider({
  pathname = "/fleet",
  children,
}: {
  pathname?: string;
  children: React.ReactNode;
}) {
  return (
    <PreviewRouteContext.Provider value={pathname}>{children}</PreviewRouteContext.Provider>
  );
}

export function usePathname(): string {
  return React.useContext(PreviewRouteContext);
}

const noop = () => {};

export function useRouter() {
  return React.useMemo(
    () => ({
      push: noop,
      replace: noop,
      refresh: noop,
      back: noop,
      forward: noop,
      prefetch: noop,
    }),
    [],
  );
}

export function useSearchParams(): URLSearchParams {
  return React.useMemo(() => new URLSearchParams(), []);
}

export function useParams<T = Record<string, string>>(): T {
  return {} as T;
}

export function useSelectedLayoutSegment(): string | null {
  return null;
}

export function useSelectedLayoutSegments(): string[] {
  return [];
}

export function redirect(_url: string): void {}
export function permanentRedirect(_url: string): void {}
export function notFound(): void {}
