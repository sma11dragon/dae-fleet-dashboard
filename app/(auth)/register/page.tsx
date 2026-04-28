"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";

interface InviteInfo {
  email: string;
  role: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const t = useTranslations("register");
  const tRoles = useTranslations("roles");
  const tCommon = useTranslations("common");

  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [tokenError, setTokenError] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setTokenError(t("noToken"));
      return;
    }
    fetch(`/api/auth/invite?token=${token}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setTokenError(data.error);
        } else {
          setInvite({ email: data.email, role: data.role });
        }
      })
      .catch(() => setTokenError(t("tokenFailed")));
  }, [token, t]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError(t("passwordMismatch"));
      return;
    }
    if (password.length < 8) {
      setError(t("passwordTooShort"));
      return;
    }

    setLoading(true);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, fullName, password }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error ?? t("registrationFailed"));
      return;
    }

    setDone(true);
    setTimeout(() => router.push("/login"), 2500);
  }

  function focusInput(e: React.FocusEvent<HTMLInputElement>) {
    e.currentTarget.style.boxShadow = "0 0 0 3px rgba(76,132,255,0.18)";
    e.currentTarget.style.borderColor = "var(--dae-blue-400)";
  }
  function blurInput(e: React.FocusEvent<HTMLInputElement>) {
    e.currentTarget.style.boxShadow = "none";
    e.currentTarget.style.borderColor = "var(--dae-border-dark)";
  }

  const inputBase: React.CSSProperties = {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid var(--dae-border-dark)",
  };

  return (
    <div
      className="relative min-h-screen flex items-center justify-center px-4"
      style={{ background: "var(--dae-bg)" }}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse 60% 50% at 50% 40%, rgba(31,60,136,0.18) 0%, transparent 70%)",
        }}
      />

      <div className="relative w-full max-w-sm">
        <div className="flex justify-center mb-8">
          <Image
            src="/logos/dae-logo.svg"
            alt="DAE Logo"
            width={110}
            height={36}
            priority
            className="object-contain"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = "/logos/dae-logo-nobackground.png";
            }}
          />
        </div>

        <div
          className="rounded-2xl p-8"
          style={{
            background: "var(--dae-surface)",
            border: "1px solid var(--dae-border-dark)",
            boxShadow: "var(--shadow-elevated)",
          }}
        >
          <h1 className="text-lg font-semibold text-foreground mb-1 tracking-tight">
            {t("title")}
          </h1>
          <p className="text-[13px] text-muted-foreground mb-6">
            {t("subtitle")}
          </p>

          {tokenError && (
            <div
              className="flex items-center gap-2 text-[13px] rounded-lg px-3 py-2.5 mb-4"
              style={{
                color: "var(--fleet-danger)",
                background: "rgba(239,68,68,0.08)",
                border: "1px solid rgba(239,68,68,0.18)",
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              {tokenError}
            </div>
          )}

          {done && (
            <div
              className="flex items-center gap-2 text-[13px] rounded-lg px-3 py-2.5 mb-4"
              style={{
                color: "var(--fleet-success)",
                background: "rgba(34,197,94,0.08)",
                border: "1px solid rgba(34,197,94,0.18)",
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {t("accountCreated")}
            </div>
          )}

          {invite && !done && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.07em] mb-1.5">
                  {t("emailLabel")}
                </label>
                <input
                  type="email"
                  value={invite.email}
                  readOnly
                  className="w-full rounded-lg px-3 py-2.5 text-[13px] text-muted-foreground/40 cursor-not-allowed outline-none"
                  style={inputBase}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.07em] mb-1.5">
                  {t("roleLabel")}
                </label>
                <input
                  type="text"
                  value={tRoles(invite.role as Parameters<typeof tRoles>[0]) ?? invite.role}
                  readOnly
                  className="w-full rounded-lg px-3 py-2.5 text-[13px] text-muted-foreground/40 cursor-not-allowed outline-none"
                  style={inputBase}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.07em] mb-1.5">
                  {t("fullNameLabel")}
                </label>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("fullNamePlaceholder")}
                  className="w-full rounded-lg px-3 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/40 outline-none transition-[box-shadow]"
                  style={inputBase}
                  onFocus={focusInput}
                  onBlur={blurInput}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.07em] mb-1.5">
                  {t("passwordLabel")}
                </label>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("passwordPlaceholder")}
                  className="w-full rounded-lg px-3 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/40 outline-none transition-[box-shadow]"
                  style={inputBase}
                  onFocus={focusInput}
                  onBlur={blurInput}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.07em] mb-1.5">
                  {t("confirmPasswordLabel")}
                </label>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t("confirmPasswordPlaceholder")}
                  className="w-full rounded-lg px-3 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/40 outline-none transition-[box-shadow]"
                  style={inputBase}
                  onFocus={focusInput}
                  onBlur={blurInput}
                />
              </div>

              {error && (
                <div
                  className="flex items-center gap-2 text-[13px] rounded-lg px-3 py-2.5"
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

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 text-white text-[13px] font-semibold rounded-lg py-2.5 transition-opacity disabled:opacity-60 disabled:cursor-not-allowed"
                style={{ background: "linear-gradient(135deg, var(--dae-blue-900), var(--dae-blue-700))" }}
                onMouseEnter={e => { if (!loading) e.currentTarget.style.opacity = "0.88"; }}
                onMouseLeave={e => { e.currentTarget.style.opacity = "1"; }}
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? t("creatingAccount") : t("createAccount")}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-[11px] text-muted-foreground/50">
            {t("alreadyHaveAccount")}{" "}
            <a
              href="/login"
              className="transition-opacity hover:opacity-80"
              style={{ color: "var(--dae-blue-400)" }}
            >
              {t("signIn")}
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
