import "server-only";
import { eq, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "./db";
import { store } from "./redis";
import { articles } from "./schema";

const DAY = 86_400_000;
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
const last7 = () => Array.from({ length: 7 }, (_, i) => `views:day:${dayKey(new Date(Date.now() - i * DAY))}`);

export async function recordView(id: string) {
  const s = store();
  const today = `views:day:${dayKey()}`;
  const total = `views:total:${dayKey()}`;
  await Promise.all([s.incr(`views:${id}`), s.sadd("views:dirty", id), s.zincr("views:7d", id), s.zincr(today, id), s.incr(total)]);
  await Promise.all([s.expire(today, 8 * 86400), s.expire(total, 2 * 86400)]);
}

/** On a schedule (vercel.json), at least every 8 days: move counts into Postgres and rebuild the rolling 7-day ranking from daily buckets. */
export async function syncViews() {
  const s = store();
  let synced = 0;
  for (const id of await s.smembers("views:dirty")) {
    await s.srem("views:dirty", id);
    const n = await s.take(`views:${id}`);
    if (!n) continue;
    try {
      await db().update(articles).set({ viewCount: sql`${articles.viewCount} + ${n}`, updatedAt: sql`${articles.updatedAt}` }).where(eq(articles.id, id));
      synced += n;
    } catch (e) {
      await s.incrby(`views:${id}`, n);
      await s.sadd("views:dirty", id);
      throw e;
    }
  }
  await s.zunion("views:7d", last7());
  return synced;
}

export const todaysViews = () => store().get(`views:total:${dayKey()}`);
export const topViewed = (n: number) => store().ztop("views:7d", n);

/** Cached so reading Redis never forces a static page to become dynamic. */
export const topViewedCached = unstable_cache((n: number) => topViewed(n).catch(() => []), ["top-viewed"], { revalidate: 3600, tags: ["popular"] });
