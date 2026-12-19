import type { WordPayload } from "./schema";
import type { Lang } from "./i18n";
import { stripHtml } from "./readingTime";

type Defs = NonNullable<WordPayload["definitions"]>;

async function get<T>(url: string): Promise<T | null> {
  const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "article-reader/1.0" }, signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Dictionary ${res.status}`);
  return (await res.json()) as T;
}

async function english(word: string): Promise<Defs> {
  type R = { meanings: { partOfSpeech: string; definitions: { definition: string }[] }[] }[];
  const data = await get<R>(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
  return (data ?? []).flatMap((e) => e.meanings).slice(0, 3).flatMap((m) => m.definitions.slice(0, 1).map((d) => ({ partOfSpeech: m.partOfSpeech, text: d.definition })));
}

async function wiktionary(word: string, lang: Lang): Promise<Defs> {
  type R = Record<string, { partOfSpeech: string; definitions: { definition: string }[] }[]>;
  const data = await get<R>(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`);
  return (data?.[lang] ?? []).slice(0, 3).flatMap((m) =>
    m.definitions.map((d) => stripHtml(d.definition)).filter(Boolean).slice(0, 2).map((text) => ({ partOfSpeech: m.partOfSpeech, text })),
  );
}

export const normalizeWord = (w: string) =>
  w.normalize("NFC").replace(/[\u064B-\u0652\u0670]/g, "").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").toLowerCase();

export async function define(word: string, lang: Lang): Promise<Defs> {
  if (lang === "ur") return wiktionary(word, "ur");
  const defs = await english(word).catch(() => [] as Defs);
  return defs.length ? defs : wiktionary(word, "en");
}
