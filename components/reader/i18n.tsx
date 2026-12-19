"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { Lang } from "@/lib/lang";
import type en from "@/messages/en.json";

// Page copy stays on the server; only interface strings reach the browser.
export type ClientMessages = Omit<typeof en, "pages">;
const Ctx = createContext<{ lang: Lang; t: ClientMessages } | null>(null);

export const I18nProvider = ({ lang, t, children }: { lang: Lang; t: ClientMessages; children: ReactNode }) => <Ctx.Provider value={{ lang, t }}>{children}</Ctx.Provider>;

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("I18nProvider is missing");
  return v;
}
