import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { detectLang } from "@/lib/i18n";
import { allow } from "@/lib/ratelimit";
import { clientIp, fail, hashIp, json, sameOrigin } from "@/lib/request";
import { revalidateArticle } from "@/lib/revalidate";
import { articles, comments } from "@/lib/schema";
import { getBannedHashes, getSettings } from "@/lib/settings";
import { verifyTurnstile } from "@/lib/turnstile";

const input = z.object({
  articleId: z.uuid(),
  parentId: z.uuid().nullish(),
  name: z.string().trim().min(2).max(50),
  body: z.string().trim().min(1).max(2000),
  website: z.string().optional(), // honeypot
  turnstile: z.string().optional(),
});

export async function POST(req: Request) {
  if (!sameOrigin(req.headers)) return fail("origin", 403);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("invalid", 400);
  const { articleId, parentId, name, body, website, turnstile } = parsed.data;
  const ip = clientIp(req.headers);
  const ipHash = hashIp(ip);
  // Robots and banned visitors see the normal reply, so they have no reason to adapt.
  const decoy = () => json({ id: crypto.randomUUID(), status: "pending" }, 201);
  if (website) return decoy();
  try {
    if (!(await verifyTurnstile(turnstile, ip))) return fail("bot", 403);
    if (!(await allow("comment", ip))) return fail("rate", 429);
    if ((await getBannedHashes()).includes(ipHash)) return decoy();

    const article = await db().query.articles.findFirst({ columns: { slug: true }, where: and(eq(articles.id, articleId), eq(articles.status, "published")) });
    if (!article) return fail("invalid", 404);
    if (parentId) {
      const parent = await db().query.comments.findFirst({ where: and(eq(comments.id, parentId), eq(comments.articleId, articleId), eq(comments.status, "approved")) });
      if (!parent || parent.parentId) return fail("invalid", 400);
    }
    let status: "pending" | "approved" = "pending";
    if ((await getSettings()).autoApproveKnownNames) {
      const known = await db().query.comments.findFirst({ columns: { id: true }, where: and(eq(comments.name, name), eq(comments.status, "approved")) });
      if (known) status = "approved";
    }
    const [row] = await db().insert(comments).values({ articleId, parentId: parentId ?? null, name, body, lang: detectLang(body), status, ipHash }).returning({ id: comments.id });
    if (status === "approved") revalidateArticle(article.slug);
    return json({ id: row!.id, status }, 201);
  } catch (e) {
    console.error("comments", (e as Error).message);
    return fail("server", 500);
  }
}
