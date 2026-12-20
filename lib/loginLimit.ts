import "server-only";
import { sql } from "drizzle-orm";
import { db, hasDb } from "./db";
import { allow, LIMITS, toMs } from "./ratelimit";
import { redisClient } from "./redis";
import { hashIp } from "./request";

/** Sign-in attempts. Without Redis they are counted in the database, because memory is not shared between Vercel's servers. */
export async function allowLogin(ip: string): Promise<boolean> {
  if (!(await allow("login", ip))) return false;
  if (redisClient() || !hasDb()) return true;
  const [max, window] = LIMITS.login;
  const now = Date.now();
  const old = now - toMs(window);
  await db().execute(sql`delete from settings where key like 'login:%' and (value->>'since')::bigint < ${old}::bigint`);
  const { rows } = await db().execute<{ n: number }>(sql`
    insert into settings (key, value) values (${`login:${hashIp(ip)}`}, jsonb_build_object('n', 1, 'since', ${now}::bigint))
    on conflict (key) do update set value = jsonb_set(settings.value, '{n}', to_jsonb((settings.value->>'n')::int + 1))
    returning (value->>'n')::int as n`);
  return (rows[0]?.n ?? 1) <= max;
}
