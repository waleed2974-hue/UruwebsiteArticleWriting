import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { otherLang } from "@/lib/i18n";
import { withoutCopy } from "@/lib/original";
import { allow } from "@/lib/ratelimit";
import { clientIp, fail, json, sameOrigin } from "@/lib/request";
import { revalidateArticle } from "@/lib/revalidate";
import { articles, comments } from "@/lib/schema";
import { translateArticle, translateText } from "@/lib/translate";

export const maxDuration = 300;

const input = z.object({ type: z.enum(["article", "comment"]), id: z.uuid() });

export async function POST(req: Request) {
  if (!sameOrigin(req.headers)) return fail("origin", 403);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("invalid", 400);
  const { type, id } = parsed.data;
  try {
    return type === "article" ? await article(id, req) : await comment(id, req);
  } catch (e) {
    console.error("translate", (e as Error).message);
    return fail("unavailable", 503);
  }
}

const limited = async (req: Request) => !(await allow("translate", clientIp(req.headers)));

async function article(id: string, req: Request) {
  const row = await db().query.articles.findFirst({ where: and(eq(articles.id, id), eq(articles.status, "published")) });
  if (!row) return fail("missing", 404);
  const a = withoutCopy(row);
  const from = a.originalLang;
  if (from === "ur" ? a.bodyEn : a.bodyUr) return json({ ok: true });
  if (await limited(req)) return fail("rate", 429);
  const source = from === "ur" ? { title: a.titleUr, excerpt: a.excerptUr, body: a.bodyUr } : { title: a.titleEn, excerpt: a.excerptEn, body: a.bodyEn };
  const t = await translateArticle(source, from, otherLang(from));
  const set = from === "ur" ? { titleEn: t.title, excerptEn: t.excerpt, bodyEn: t.body } : { titleUr: t.title, excerptUr: t.excerpt, bodyUr: t.body };
  await db().update(articles).set({ ...set, originalLang: from, translationStatus: "machine" }).where(eq(articles.id, id));
  revalidateArticle(a.slug);
  return json({ ok: true });
}

async function comment(id: string, req: Request) {
  const c = await db().query.comments.findFirst({ where: and(eq(comments.id, id), eq(comments.status, "approved")) });
  if (!c) return fail("missing", 404);
  if (c.translation) return json({ text: c.translation });
  if (await limited(req)) return fail("rate", 429);
  const text = await translateText(c.body, c.lang, otherLang(c.lang));
  await db().update(comments).set({ translation: text }).where(eq(comments.id, id));
  return json({ text });
}
