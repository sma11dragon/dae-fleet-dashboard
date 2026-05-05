"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Loader2, AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");
  const t = useTranslations("login");
  const tCommon = useTranslations("common");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError(t("invalidCredentials"));
      return;
    }

    const sessionRes = await fetch("/api/auth/session");
    const session = await sessionRes.json();
    const role = session?.user?.role;

    if (!role) {
      setError(t("invalidCredentials"));
      return;
    }

    const ROLE_HOME: Record<string, string> = {
      SUPER_ADMIN: "/super/dashboard",
      COMPANY_ADMIN: "/company/dashboard",
      FLEET_ADMIN: "/fleet/dashboard",
      FLEET_MANAGER: "/fleet/dashboard",
      DRIVER: "/driver/dashboard",
    };

    const destination = callbackUrl || ROLE_HOME[role] || "/";
    router.push(destination);
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{
        background: "#EEF2FF",
        // Force light-mode CSS vars so Tailwind semantic classes (text-foreground, text-muted-foreground)
        // always render with dark text regardless of the app's dark-mode theme
        "--foreground": "#0F172A",
        "--muted-foreground": "#64748B",
        "--dae-surface": "#FFFFFF",
        "--dae-border-dark": "#E0E0E0",
      } as React.CSSProperties}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse 60% 50% at 50% 40%, rgba(31,60,136,0.07) 0%, transparent 70%)",
        }}
      />

      <div className="relative w-full max-w-sm">
        <div className="flex justify-center mb-4">
          <Image
            src="/logos/dae-logo-full.png"
            alt="DAE Logo"
            width={220}
            height={220}
            priority
            className="object-contain"
          />
        </div>

        <div
          className="rounded-2xl p-8"
          style={{
            background: "#FFFFFF",
            border: "1px solid #E2E8F0",
            boxShadow: "0 8px 32px rgba(31,60,136,0.10), 0 2px 8px rgba(31,60,136,0.06)",
          }}
        >
          <h1 className="text-lg font-semibold text-foreground mb-1 tracking-tight">
            {t("welcome")}
          </h1>
          <p className="text-[13px] text-muted-foreground mb-6">
            {t("subtitle")}
          </p>

          {error && (
            <div
              className="flex items-center gap-2 text-[13px] rounded-lg px-3 py-2.5 mb-4"
              style={{
                color: "var(--fleet-danger)",
                background: "rgba(239,68,68,0.08)",
                border: "1px solid rgba(239,68,68,0.18)",
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" suppressHydrationWarning>
            <div>
              <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.07em] mb-1.5">
                {t("emailLabel")}
              </label>
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("emailPlaceholder")}
                suppressHydrationWarning
                className="w-full rounded-lg px-3 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/40 outline-none transition-[box-shadow]"
                style={{
                  background: "#F8FAFF",
                  border: "1px solid var(--dae-border-dark)",
                }}
                onFocus={e => {
                  e.currentTarget.style.boxShadow = "0 0 0 3px rgba(76,132,255,0.18)";
                  e.currentTarget.style.borderColor = "var(--dae-blue-400)";
                }}
                onBlur={e => {
                  e.currentTarget.style.boxShadow = "none";
                  e.currentTarget.style.borderColor = "var(--dae-border-dark)";
                }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.07em] mb-1.5">
                {t("passwordLabel")}
              </label>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("passwordPlaceholder")}
                suppressHydrationWarning
                className="w-full rounded-lg px-3 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/40 outline-none transition-[box-shadow]"
                style={{
                  background: "#F8FAFF",
                  border: "1px solid var(--dae-border-dark)",
                }}
                onFocus={e => {
                  e.currentTarget.style.boxShadow = "0 0 0 3px rgba(76,132,255,0.18)";
                  e.currentTarget.style.borderColor = "var(--dae-blue-400)";
                }}
                onBlur={e => {
                  e.currentTarget.style.boxShadow = "none";
                  e.currentTarget.style.borderColor = "var(--dae-border-dark)";
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 text-white text-[13px] font-semibold rounded-lg py-2.5 transition-opacity disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ background: "linear-gradient(135deg, var(--dae-blue-900), var(--dae-blue-700))" }}
              onMouseEnter={e => { if (!loading) e.currentTarget.style.opacity = "0.88"; }}
              onMouseLeave={e => { e.currentTarget.style.opacity = "1"; }}
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? t("signingIn") : t("signIn")}
            </button>
          </form>

          <div className="mt-4 flex justify-center">
            <LanguageSwitcher />
          </div>

          <p className="mt-4 text-center text-[11px] text-muted-foreground/50">
            {t("needAccess")}{" "}
            <a
              href="/register"
              className="transition-opacity hover:opacity-80"
              style={{ color: "var(--dae-blue-400)" }}
            >
              {t("useInviteLink")}
            </a>
          </p>
        </div>

        <p className="mt-5 text-center text-[11px] text-muted-foreground/30">
          {tCommon("copyright")} {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
