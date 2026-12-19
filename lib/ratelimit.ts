import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { redisClient } from "./redis";

export const LIMITS = {
  login: [5, "15 m"],
  comment: [3, "10 m"],
  translate: [10, "1 m"],
  explain: [20, "1 m"],
  dictionary: [60, "1 m"],
  views: [60, "1 m"],
} as const satisfies Record<string, readonly [number, Duration]>;

export type LimitName = keyof typeof LIMITS;

const UNIT: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000 };
export const toMs = (d: string) => {
  const [n, u] = d.split(" ");
  return Number(n) * (UNIT[u ?? ""] ?? 1000);
};

const g = globalThis as unknown as { __limiters?: Map<string, Ratelimit>; __hits?: Map<string, number[]> };
const limiters: Map<string, Ratelimit> = (g.__limiters ??= new Map());
const hits: Map<string, number[]> = (g.__hits ??= new Map());

/** Returns true when the request is allowed. Falls back to a per-process window when Redis is not configured. */
export async function allow(name: LimitName, id: string): Promise<boolean> {
  const [max, window] = LIMITS[name];
  const redis = redisClient();
  if (redis) {
    let rl = limiters.get(name);
    if (!rl) limiters.set(name, (rl = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(max, window), prefix: `rl:${name}` })));
    return (await rl.limit(id)).success;
  }
  const now = Date.now();
  const key = `${name}:${id}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < toMs(window));
  if (recent.length >= max) return false;
  recent.push(now);
  if (hits.size > 10_000) hits.clear();
  hits.set(key, recent);
  return true;
}
