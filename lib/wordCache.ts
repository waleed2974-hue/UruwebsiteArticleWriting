import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "./db";
import type { Lang } from "./i18n";
import { wordLookupCache as t, type WordPayload } from "./schema";

export const readWord = async (word: string, lang: Lang) => (await db().query.wordLookupCache.findFirst({ where: and(eq(t.word, word), eq(t.lang, lang)) }))?.payload ?? {};

export async function saveWord(word: string, lang: Lang, payload: WordPayload) {
  await db().insert(t).values({ word, lang, payload }).onConflictDoUpdate({ target: [t.word, t.lang], set: { payload: sql`${t.payload} || excluded.payload` } });
}
