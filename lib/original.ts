import { otherLang, type Lang } from "./lang";

const plain = (html: string) => html.replace(/<[^>]*>|&nbsp;/g, " ");
export const hasText = (html: string) => /<img\b/i.test(html) || plain(html).trim() !== "";

/** The language the words are really in, whichever tab they are under. Null when there are none. */
export function scriptOf(html: string): Lang | null {
  const t = plain(html);
  const ur = t.match(/[\u0600-\u06FF]/g)?.length ?? 0;
  const en = t.match(/[A-Za-z]/g)?.length ?? 0;
  return ur + en === 0 ? null : ur >= en ? "ur" : "en";
}

/** The language an article was written in: the chosen one, unless its tab is empty or only repeats the other tab's text. */
export function writtenIn(a: { originalLang: Lang; bodyUr: string; bodyEn: string }): Lang {
  const body = { ur: a.bodyUr, en: a.bodyEn };
  const other = otherLang(a.originalLang);
  if (!hasText(body[other])) return a.originalLang;
  if (!hasText(body[a.originalLang])) return other;
  return scriptOf(body[a.originalLang]) === other && scriptOf(body[other]) === other ? other : a.originalLang;
}

type Both = { originalLang: Lang; titleUr: string; titleEn: string; excerptUr: string; excerptEn: string; bodyUr: string; bodyEn: string; translationStatus: "none" | "machine" | "reviewed" };

/** When both tabs hold the same text, the second one is a copy, not a translation. It counts as missing, so readers get a real one. */
export function withoutCopy<T extends Both>(a: T): T {
  if (!hasText(a.bodyUr) || a.bodyUr !== a.bodyEn) return a;
  const originalLang = writtenIn(a);
  const blank = originalLang === "en" ? { titleUr: "", excerptUr: "", bodyUr: "" } : { titleEn: "", excerptEn: "", bodyEn: "" };
  return { ...a, ...blank, originalLang, translationStatus: "none" };
}
