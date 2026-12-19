import { Redis } from "@upstash/redis";

/** The handful of Redis commands the site uses, so a local in-memory stand-in can implement them. */
export interface Store {
  incr(key: string): Promise<number>;
  incrby(key: string, n: number): Promise<number>;
  get(key: string): Promise<number>;
  take(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<void>;
  sadd(key: string, member: string): Promise<void>;
  srem(key: string, member: string): Promise<void>;
  smembers(key: string): Promise<string[]>;
  zincr(key: string, member: string): Promise<void>;
  ztop(key: string, n: number): Promise<{ member: string; score: number }[]>;
  zunion(dest: string, keys: string[]): Promise<void>;
}

const g = globalThis as unknown as { __mem?: Store; __redis?: Redis };

export function redisClient(): Redis | null {
  // Vercel's Upstash integration may use either pair of names.
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return (g.__redis ??= new Redis({ url, token }));
}

function upstash(r: Redis): Store {
  return {
    incr: (k) => r.incr(k),
    incrby: (k, n) => r.incrby(k, n),
    get: async (k) => Number((await r.get(k)) ?? 0),
    take: async (k) => Number((await r.getdel(k)) ?? 0),
    expire: async (k, s) => void (await r.expire(k, s)),
    sadd: async (k, m) => void (await r.sadd(k, m)),
    srem: async (k, m) => void (await r.srem(k, m)),
    smembers: (k) => r.smembers(k),
    zincr: async (k, m) => void (await r.zincrby(k, 1, m)),
    ztop: async (k, n) => {
      const flat = await r.zrange<(string | number)[]>(k, 0, n - 1, { rev: true, withScores: true });
      const out: { member: string; score: number }[] = [];
      for (let i = 0; i < flat.length; i += 2) out.push({ member: String(flat[i]), score: Number(flat[i + 1]) });
      return out;
    },
    zunion: async (d, keys) => {
      const [first, ...rest] = keys;
      if (first) await r.zunionstore(d, keys.length, [first, ...rest]);
    },
  };
}

/** Single-process stand-in for development and tests. Counts are lost on restart. */
export function memoryStore(): Store {
  const nums = new Map<string, number>();
  const sets = new Map<string, Set<string>>();
  const z = new Map<string, Map<string, number>>();
  const set = (k: string) => sets.get(k) ?? sets.set(k, new Set()).get(k)!;
  const zset = (k: string) => z.get(k) ?? z.set(k, new Map()).get(k)!;
  const add = (k: string, n: number) => {
    const v = (nums.get(k) ?? 0) + n;
    nums.set(k, v);
    return v;
  };
  return {
    incr: async (k) => add(k, 1),
    incrby: async (k, n) => add(k, n),
    get: async (k) => nums.get(k) ?? 0,
    take: async (k) => {
      const v = nums.get(k) ?? 0;
      nums.delete(k);
      return v;
    },
    expire: async () => {},
    sadd: async (k, m) => void set(k).add(m),
    srem: async (k, m) => void set(k).delete(m),
    smembers: async (k) => [...set(k)],
    zincr: async (k, m) => void zset(k).set(m, (zset(k).get(m) ?? 0) + 1),
    ztop: async (k, n) => [...zset(k)].map(([member, score]) => ({ member, score })).sort((a, b) => b.score - a.score).slice(0, n),
    zunion: async (d, keys) => {
      const out = new Map<string, number>();
      for (const k of keys) for (const [m, s] of zset(k)) out.set(m, (out.get(m) ?? 0) + s);
      z.set(d, out);
    },
  };
}

export function store(): Store {
  const r = redisClient();
  return r ? upstash(r) : (g.__mem ??= memoryStore());
}
