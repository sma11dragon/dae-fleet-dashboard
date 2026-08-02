"use client";

// The context wrapper every preview card renders inside (`cfg.provider`).
//
// It mirrors app/layout.tsx minus the server pieces: translations come from the
// real `messages/en.json` so components render the copy they ship with, and
// next-themes supplies the `useTheme()` the TopBar reads. Auth and routing are
// covered by the shims in `.design-sync/shims/`.
import * as React from "react";
import { NextIntlClientProvider } from "next-intl";
import { ThemeProvider } from "next-themes";
import { PreviewRouteProvider } from "./shims/next-navigation";
import messages from "../messages/en.json";

export function PreviewProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider
      locale="en"
      messages={messages}
      timeZone="Asia/Singapore"
      now={new Date("2026-01-15T09:00:00.000Z")}
    >
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
        <PreviewRouteProvider pathname="/fleet">{children}</PreviewRouteProvider>
      </ThemeProvider>
    </NextIntlClientProvider>
  );
}
