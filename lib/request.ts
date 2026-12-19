import { createHash } from "node:crypto";

type H = { get(name: string): string | null };

/** x-real-ip is set by Vercel and cannot be forged by the visitor there. */
export const clientIp = (h: H) => h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1";

export const hashIp = (ip: string) => createHash("sha256").update(`${process.env.IP_HASH_SALT ?? "dev-salt"}:${ip}`).digest("hex");

/** Mutating route handlers accept same-origin browser requests only. */
export function sameOrigin(h: H) {
  const origin = h.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === h.get("host");
  } catch {
    return false;
  }
}

export const isBot = (ua: string | null) => !ua || /bot|crawl|spider|slurp|preview|headless|lighthouse|curl|wget|python|facebookexternalhit/i.test(ua);

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const fail = (code: string, status: number) => json({ error: code }, status);
