import type { Lang } from "./i18n";

type L = { titleUr: string; titleEn: string; excerptUr: string; excerptEn: string };

/** Text in the requested language, falling back to the other one; `lang` says which was used. */
export function localized(a: L, lang: Lang): { title: string; excerpt: string; lang: Lang } {
  const ur = { title: a.titleUr, excerpt: a.excerptUr, lang: "ur" as const };
  const en = { title: a.titleEn, excerpt: a.excerptEn, lang: "en" as const };
  const [first, second] = lang === "ur" ? [ur, en] : [en, ur];
  return first.title ? first : second;
}
