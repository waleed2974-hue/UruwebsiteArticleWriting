import { dirOf, type Lang } from "@/lib/lang";

type T = { titleUr: string; titleEn: string; originalLang: Lang };

export function Title({ a }: { a: T }) {
  const own = a.originalLang === "ur" ? a.titleUr : a.titleEn;
  const lang: Lang = own ? a.originalLang : a.titleUr ? "ur" : "en";
  return <span lang={lang} dir={dirOf(lang)}>{own || a.titleUr || a.titleEn || "Untitled"}</span>;
}

export const when = (d: Date | string | null) => (d ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" }).format(new Date(d)) : "");

export const STATUS = { draft: "Draft", scheduled: "Scheduled", published: "Published" } as const;
