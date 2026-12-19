import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { articles, comments } from "@/lib/schema";
import { topViewed } from "@/lib/views";

export const PER_PAGE = 25;

export async function listArticles({ q, status, lang, page }: { q: string; status: string; lang: string; page: number }) {
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const where = and(
    q ? or(ilike(articles.titleUr, like), ilike(articles.titleEn, like), ilike(articles.slug, like)) : undefined,
    status === "draft" || status === "scheduled" || status === "published" ? eq(articles.status, status) : undefined,
    lang === "ur" || lang === "en" ? eq(articles.originalLang, lang) : undefined,
  );
  const [rows, [n]] = await Promise.all([
    db().select({ id: articles.id, slug: articles.slug, titleUr: articles.titleUr, titleEn: articles.titleEn, originalLang: articles.originalLang, status: articles.status, translationStatus: articles.translationStatus, viewCount: articles.viewCount, publishAt: articles.publishAt, publishedAt: articles.publishedAt, updatedAt: articles.updatedAt })
      .from(articles).where(where).orderBy(desc(articles.updatedAt)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db().select({ n: count() }).from(articles).where(where),
  ]);
  return { rows, total: n?.n ?? 0 };
}

export async function scheduled() {
  return db().select({ id: articles.id, titleUr: articles.titleUr, titleEn: articles.titleEn, originalLang: articles.originalLang, publishAt: articles.publishAt }).from(articles).where(eq(articles.status, "scheduled")).orderBy(asc(articles.publishAt)).limit(20);
}

export async function topWeek() {
  const top = await topViewed(5);
  if (!top.length) return [];
  const rows = await db().select({ id: articles.id, titleUr: articles.titleUr, titleEn: articles.titleEn, originalLang: articles.originalLang }).from(articles).where(inArray(articles.id, top.map((t) => t.member)));
  return top.flatMap((t) => rows.filter((r) => r.id === t.member).map((r) => ({ ...r, views: t.score })));
}

export async function listComments(status: "pending" | "approved" | "rejected") {
  return db().select({ id: comments.id, parentId: comments.parentId, name: comments.name, body: comments.body, status: comments.status, ipHash: comments.ipHash, createdAt: comments.createdAt, articleId: articles.id, titleUr: articles.titleUr, titleEn: articles.titleEn })
    .from(comments).innerJoin(articles, eq(comments.articleId, articles.id)).where(eq(comments.status, status)).orderBy(desc(comments.createdAt)).limit(100);
}
