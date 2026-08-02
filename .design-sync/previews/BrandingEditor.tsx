import { BrandingEditor } from "fleet-dashboard";

// BrandingEditor loads its company list and branding record from the fleet API
// on mount. There is no server behind a preview card, so this stubs the two GET
// endpoints with the shapes the component expects — without it the card renders
// an empty company picker and throws on `Response.json()`.
const FIXTURES: Record<string, unknown> = {
  "/api/super/companies": {
    companies: [
      { id: "1", name: "DAE Energy", type: "FLEET" },
      { id: "2", name: "Flash Express", type: "FLEET" },
      { id: "3", name: "PetroMas Retail", type: "STATION" },
    ],
  },
  "/api/companies/1/branding": {
    branding: {
      primaryColor: "#1F3C88",
      accentColor: "#4C84FF",
      bgColor: "#0D1829",
      fontFamily: "Inter",
      logoUrl: null,
      companyName: "DAE Energy",
    },
  },
};

if (typeof window !== "undefined" && !(window as Record<string, unknown>).__dsBrandingStub) {
  (window as Record<string, unknown>).__dsBrandingStub = true;
  const realFetch = window.fetch.bind(window);
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : String((input as Request).url ?? input);
    const key = Object.keys(FIXTURES).find((k) => url.endsWith(k));
    if (key) {
      return Promise.resolve(
        new Response(JSON.stringify(FIXTURES[key]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }
    return realFetch(input as RequestInfo, init);
  }) as typeof window.fetch;
}

export const Default = () => (
  <div className="max-w-3xl">
    <BrandingEditor />
  </div>
);
