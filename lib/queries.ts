import "server-only";
import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { cache } from "react";
import { db, hasDb } from "./db";
import { articles, categories, comments } from "./schema";
import { topViewedCached } from "./views";

const card = {
  id: articles.id, slug: articles.slug, titleUr: articles.titleUr, titleEn: articles.titleEn, excerptUr: articles.excerptUr, excerptEn: articles.excerptEn,
  coverImageUrl: articles.coverImageUrl, coverAlt: articles.coverAlt, readingMinutes: articles.readingMinutes, publishedAt: articles.publishedAt,
  originalLang: articles.originalLang, categoryUr: categories.nameUr, categoryEn: categories.nameEn, categorySlug: categories.slug,
};
const published = eq(articles.status, "published");
const base = () => db().select(card).from(articles).leftJoin(categories, eq(articles.categoryId, categories.id)).$dynamic();

export type Card = Awaited<ReturnType<typeof byCategory>>[number];

export async function byCategory(categoryId: string, limit = 60) {
  return base().where(and(published, eq(articles.categoryId, categoryId))).orderBy(desc(articles.publishedAt)).limit(limit);
}

export async function latest(limit: number): Promise<Card[]> {
  if (!hasDb()) return [];
  return base().where(published).orderBy(desc(articles.publishedAt)).limit(limit);
}

export async function popular(limit: number, excludeId?: string): Promise<Card[]> {
  if (!hasDb()) return [];
  const ids = (await topViewedCached(limit + 4)).map((t) => t.member);
  const rows = ids.length ? await base().where(and(published, inArray(articles.id, ids))) : [];
  rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  if (rows.length <= limit) {
    // Not enough recent traffic: top up with all-time views.
    const more = await base().where(published).orderBy(desc(articles.viewCount), desc(articles.publishedAt)).limit(limit + 1);
    for (const m of more) if (!rows.some((r) => r.id === m.id)) rows.push(m);
  }
  return rows.filter((r) => r.id !== excludeId).slice(0, limit);
}

export const allCategories = cache(async () => (hasDb() ? db().select().from(categories).orderBy(asc(categories.createdAt)) : []));

export const categoryBySlug = cache(async (slug: string) => (hasDb() ? db().query.categories.findFirst({ where: eq(categories.slug, slug) }) : undefined));

export const articleBySlug = cache(async (slug: string) => {
  if (!hasDb()) return null;
  const [row] = await db().select({ article: articles, category: categories }).from(articles).leftJoin(categories, eq(articles.categoryId, categories.id)).where(and(published, eq(articles.slug, slug))).limit(1);
  return row ?? null;
});

export async function allPublished() {
  if (!hasDb()) return [];
  return db().select({ slug: articles.slug, updatedAt: articles.updatedAt }).from(articles).where(published).orderBy(desc(articles.publishedAt)).limit(20_000);
}

export async function search(q: string): Promise<Card[]> {
  if (!hasDb() || !q.trim()) return [];
  const folded = sql`translate(${q}::text, 'يكىة', 'یکیہ')`;
  const query = sql`(websearch_to_tsquery('simple', ${folded}) || websearch_to_tsquery('english', ${folded}))`;
  return base().where(and(published, sql`${articles.searchVector} @@ ${query}`)).orderBy(sql`ts_rank(${articles.searchVector}, ${query}) desc`, desc(articles.publishedAt)).limit(40);
}

export async function approvedComments(articleId: string) {
  return db().select({ id: comments.id, parentId: comments.parentId, name: comments.name, body: comments.body, lang: comments.lang, createdAt: comments.createdAt })
    .from(comments).where(and(eq(comments.articleId, articleId), eq(comments.status, "approved"))).orderBy(desc(comments.createdAt)).limit(500);
}

export async function pendingCount() {
  const [r] = await db().select({ n: count() }).from(comments).where(eq(comments.status, "pending"));
  return r?.n ?? 0;
}
