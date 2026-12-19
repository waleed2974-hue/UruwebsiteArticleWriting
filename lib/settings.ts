import "server-only";
import { cache } from "react";
import { db, hasDb } from "./db";
import { settings } from "./schema";
import { settingsSchema, type SiteSettings } from "./settingsSchema";

export const getSettings = cache(async (): Promise<SiteSettings> => {
  const fallback = settingsSchema.parse({});
  if (!hasDb()) return fallback;
  const rows = await db().select().from(settings);
  const raw = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const out: Record<string, unknown> = { ...fallback };
  // One bad row must not take the whole site down, so each key is checked alone.
  for (const [k, s] of Object.entries(settingsSchema.shape)) {
    const r = s.safeParse(raw[k]);
    if (r.success) out[k] = r.data;
  }
  return out as SiteSettings;
});

export async function setSetting(key: string, value: unknown) {
  await db().insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}

export async function getBannedHashes(): Promise<string[]> {
  const row = await db().query.settings.findFirst({ where: (s, { eq }) => eq(s.key, "bannedIpHashes") });
  return Array.isArray(row?.value) ? (row.value as string[]) : [];
}

export function adsenseClient(s: SiteSettings) {
  const c = s.adsenseClient || process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "";
  return /^ca-pub-\d+$/.test(c) ? c : "";
}
