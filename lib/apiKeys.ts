import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, hasDb } from "./db";
import { settings } from "./schema";
import { authSecret } from "./session";
import { setSetting } from "./settings";

/** Values the owner can enter in the dashboard. Each falls back to the environment variable of the same name. */
export const API_FIELDS = {
  GEMINI_API_KEY: { secret: true, pattern: /^[\x21-\x7e]{10,400}$/ },
  GEMINI_MODEL: { secret: false, pattern: /^[\w.-]{1,80}$/ },
  GROQ_API_KEY: { secret: true, pattern: /^[\x21-\x7e]{10,400}$/ },
  GROQ_MODEL: { secret: false, pattern: /^[\w.-]+(\/[\w.-]+)?$/ },
  BLOB_READ_WRITE_TOKEN: { secret: true, pattern: /^vercel_blob_rw_[\w-]{10,400}$/ },
} as const;
export type ApiField = keyof typeof API_FIELDS;
/** What the dashboard is told. A secret never leaves the server: only its last four characters do. */
export type ApiStatus = Record<ApiField, { from: "dashboard" | "environment" | "none" | "unreadable"; hint: string }>;

const ROW = "apiKeys";
const cipherKey = () => {
  const secret = authSecret();
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return Buffer.from(hkdfSync("sha256", secret, "", "api-keys", 32));
};

export function encrypt(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cipherKey(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
/** Returns null when the text was encrypted under a different AUTH_SECRET, or changed. */
export function decrypt(sealed: string): string | null {
  try {
    const b = Buffer.from(sealed, "base64");
    const d = createDecipheriv("aes-256-gcm", cipherKey(), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

async function stored(): Promise<Partial<Record<ApiField, string>>> {
  if (!hasDb()) return {};
  const [row] = await db().select().from(settings).where(eq(settings.key, ROW));
  return row?.value && typeof row.value === "object" ? (row.value as Partial<Record<ApiField, string>>) : {};
}

/** The dashboard's value first, then the environment's. */
export async function apiValues(): Promise<Record<ApiField, string>> {
  const s = await stored();
  return Object.fromEntries((Object.keys(API_FIELDS) as ApiField[]).map((k) => [k, (s[k] && decrypt(s[k])) || process.env[k] || ""])) as Record<ApiField, string>;
}

export async function setApiValue(field: ApiField, value: string | null) {
  const next = await stored();
  if (value === null) delete next[field];
  else next[field] = encrypt(value);
  await setSetting(ROW, next);
}

export async function apiStatus(): Promise<ApiStatus> {
  const s = await stored();
  return Object.fromEntries(
    (Object.keys(API_FIELDS) as ApiField[]).map((k) => {
      const own = s[k] ? decrypt(s[k]) : "";
      const value = own || process.env[k] || "";
      const from = own ? "dashboard" : s[k] ? "unreadable" : value ? "environment" : "none";
      return [k, { from, hint: API_FIELDS[k].secret ? (value.length >= 10 ? value.slice(-4) : "") : value }];
    }),
  ) as ApiStatus;
}

/** Asks the service itself. `bad` means it refused the value; `unknown` means it could not be reached. */
export async function checkApiValue(field: ApiField, value: string): Promise<"ok" | "bad" | "unknown"> {
  const all = { ...(await apiValues()), [field]: value };
  const ask = async (url: string, headers: Record<string, string>) => {
    try {
      const r = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
      return r.ok ? "ok" : [400, 401, 403, 404].includes(r.status) ? "bad" : "unknown";
    } catch {
      return "unknown";
    }
  };
  const google = { "x-goog-api-key": all.GEMINI_API_KEY };
  const groq = { Authorization: `Bearer ${all.GROQ_API_KEY}` };
  switch (field) {
    case "GEMINI_API_KEY": return ask("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", google);
    case "GEMINI_MODEL": return all.GEMINI_API_KEY ? ask(`https://generativelanguage.googleapis.com/v1beta/models/${value}`, google) : "unknown";
    case "GROQ_API_KEY": return ask("https://api.groq.com/openai/v1/models", groq);
    case "GROQ_MODEL": return all.GROQ_API_KEY ? ask(`https://api.groq.com/openai/v1/models/${value}`, groq) : "unknown";
    case "BLOB_READ_WRITE_TOKEN": {
      const { BlobAccessError, BlobStoreNotFoundError, list } = await import("@vercel/blob");
      try {
        await list({ token: value, limit: 1 });
        return "ok";
      } catch (e) {
        return e instanceof BlobAccessError || e instanceof BlobStoreNotFoundError ? "bad" : "unknown";
      }
    }
  }
}
