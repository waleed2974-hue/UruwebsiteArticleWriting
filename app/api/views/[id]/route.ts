import { z } from "zod";
import { db } from "@/lib/db";
import { allow } from "@/lib/ratelimit";
import { clientIp, fail, isBot, sameOrigin } from "@/lib/request";
import { recordView } from "@/lib/views";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req.headers)) return fail("origin", 403);
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return fail("invalid", 400);
  const ok = !isBot(req.headers.get("user-agent")) && (await allow("views", clientIp(req.headers)));
  if (ok) {
    // Unknown ids would otherwise let anyone fill the ranking with junk.
    const real = await db().query.articles.findFirst({ columns: { id: true }, where: (a, { and, eq }) => and(eq(a.id, id.data), eq(a.status, "published")) });
    if (real) await recordView(id.data);
  }
  return new Response(null, { status: 204 });
}
