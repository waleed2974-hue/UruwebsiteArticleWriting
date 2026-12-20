import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, hasDb } from "./db";
import { settings } from "./schema";

export const MIN_PASSWORD = 12;
const ROW = "owner";
/** Fingerprint of the private setup link. The link itself is random, 256 bits long, and not stored here. */
const SETUP_LINK_SHA256 = "56aae6d0d8f70cff80dc7ee6fe8beea5b9723cf3e9cff018e1de02f0c611d1b2";
const sha = (s: string) => createHash("sha256").update(s).digest();
export const same = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));
export const setupLinkOk = (token: string) => timingSafeEqual(sha(token), Buffer.from(SETUP_LINK_SHA256, "hex"));

const row = z.object({ email: z.string().min(3), hash: z.string().startsWith("$2") });
export type Owner = { email: string; hash?: string; plain?: string };

/** Who may sign in: the environment's values when complete, otherwise what the owner chose on the setup page. */
export async function getOwner(): Promise<Owner | null> {
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const hash = (process.env.ADMIN_PASSWORD_HASH ?? "").replace(/\\\$/g, "$");
  const plain = process.env.ADMIN_PASSWORD ?? "";
  if (email && hash) return { email, hash };
  if (email && plain.length >= MIN_PASSWORD) return { email, plain };
  if (plain) console.error("ADMIN_PASSWORD is ignored: it needs ADMIN_EMAIL and at least 12 characters");
  if (!hasDb()) return null;
  const [found] = await db().select().from(settings).where(eq(settings.key, ROW));
  const r = row.safeParse(found?.value);
  return r.success ? r.data : null;
}

/** Works once: the first owner stays, even if two requests arrive together. */
export async function createOwner(email: string, hash: string): Promise<boolean> {
  const made = await db().insert(settings).values({ key: ROW, value: { email, hash } }).onConflictDoNothing().returning({ key: settings.key });
  return made.length === 1;
}
