export const LANGS = ["ur", "en"] as const;
export type Lang = (typeof LANGS)[number];

export const isLang = (v: unknown): v is Lang => v === "ur" || v === "en";
export const otherLang = (l: Lang): Lang => (l === "ur" ? "en" : "ur");
export const dirOf = (l: Lang) => (l === "ur" ? "rtl" : "ltr");

export function fill(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}

export function formatDate(d: Date | string | null, lang: Lang) {
  if (!d) return "";
  return new Intl.DateTimeFormat(lang === "ur" ? "ur-PK" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" }).format(new Date(d));
}

/** Home lives at "/" for Urdu (the default) and "/en" for English. */
export const homePath = (l: Lang) => (l === "ur" ? "/" : "/en");

export const detectLang = (text: string): Lang => (/[\u0600-\u06FF]/.test(text) ? "ur" : "en");
