// design-sync shim for `next-auth/react` — previews have no auth server, so
// the session is a fixed signed-in stub and sign-in/out are no-ops.
// Aliased in tsconfig.sync.json.
import * as React from "react";

const PREVIEW_SESSION = {
  user: {
    name: "Siew Loong Chan",
    email: "siewloong.chan@daeit.com.sg",
    image: null,
    role: "FLEET_ADMIN",
  },
  expires: "2099-01-01T00:00:00.000Z",
};

export function useSession() {
  return {
    data: PREVIEW_SESSION,
    status: "authenticated" as const,
    update: async () => PREVIEW_SESSION,
  };
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export async function signIn(): Promise<undefined> {
  return undefined;
}

export async function signOut(): Promise<undefined> {
  return undefined;
}

export async function getSession() {
  return PREVIEW_SESSION;
}

export async function getCsrfToken() {
  return "preview";
}

export async function getProviders() {
  return null;
}
