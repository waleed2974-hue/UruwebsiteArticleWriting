import { and, eq, lte, sql } from "drizzle-orm";
import { cronAllowed } from "@/lib/cron";
import { db } from "@/lib/db";
import { fail, json } from "@/lib/request";
import { revalidateArticle, revalidatePublic } from "@/lib/revalidate";
import { articles } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!cronAllowed(req)) return fail("unauthorized", 401);
  const rows = await db().update(articles).set({ status: "published", publishedAt: sql`${articles.publishAt}` })
    .where(and(eq(articles.status, "scheduled"), lte(articles.publishAt, new Date()))).returning({ slug: articles.slug });
  if (rows.length) {
    revalidatePublic();
    rows.forEach((r) => revalidateArticle(r.slug));
  }
  return json({ published: rows.map((r) => r.slug) });
}
