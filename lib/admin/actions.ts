"use server";
import { scriptOf, writtenIn } from "@/lib/original";
import { put, del } from "@vercel/blob";
import { and, eq, ne } from "drizzle-orm";
import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { z } from "zod";
import { AiUnavailable } from "@/lib/ai";
import { API_FIELDS, apiValues, checkApiValue, setApiValue, type ApiField } from "@/lib/apiKeys";
import { toBlocks, type Block } from "@/lib/articleBody";
import { signIn, signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { otherLang, type Lang } from "@/lib/lang";
import { readingMinutes } from "@/lib/readingTime";
import { requireAdmin } from "@/lib/requireAdmin";
import { revalidateArticle, revalidatePublic } from "@/lib/revalidate";
import { sanitizeHtml } from "@/lib/sanitize";
import { articles, categories, comments, type Article } from "@/lib/schema";
import { getBannedHashes, setSetting } from "@/lib/settings";
import { settingsSchema } from "@/lib/settingsSchema";
import { slugify } from "@/lib/slug";
import { translateArticle, type Translatable } from "@/lib/translate";

export type Result<T = object> = ({ ok: true; warning?: string } & T) | { ok: false; error: string };
const no = (error: string) => ({ ok: false as const, error });
const firstIssue = (e: z.ZodError) => `${e.issues[0]?.path.join(" ") || "Form"}: ${e.issues[0]?.message ?? "invalid"}`;

/* ---------- Session ---------- */

/** The one action without requireAdmin(): it is how a session starts. Limits live in authorize(). */
export async function login(_prev: string | null, form: FormData): Promise<string | null> {
  try {
    await signIn("credentials", { email: String(form.get("email") ?? ""), password: String(form.get("password") ?? ""), turnstile: String(form.get("turnstile") ?? ""), redirect: false });
  } catch (e) {
    if (!(e instanceof AuthError)) throw e;
    const code = (e as AuthError & { code?: string }).code;
    if (code === "rate") return "Too many attempts. Wait 15 minutes, then try again.";
    if (code === "bot") return "The robot check did not finish. Wait for it, then sign in again.";
    return "The email or password is wrong.";
  }
  redirect("/");
}

export async function logout() {
  await requireAdmin();
  await signOut({ redirect: false });
  redirect("/login");
}

/* ---------- Articles ---------- */

const text = (max: number) => z.string().max(max);
const articleInput = z.object({
  id: z.uuid().nullable(),
  intent: z.enum(["autosave", "save", "schedule", "publish", "unpublish"]),
  originalLang: z.enum(["ur", "en"]),
  titleUr: text(300), titleEn: text(300), excerptUr: text(1000), excerptEn: text(1000), bodyUr: text(500_000), bodyEn: text(500_000),
  translationStatus: z.enum(["none", "machine", "reviewed"]),
  slug: text(120),
  coverImageUrl: z.string().trim().max(1000).refine((u) => u === "" || /^\/(?!\/)/.test(u) || /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//.test(u), "Upload the cover image here, or pick one from Media"),
  coverAlt: text(300),
  categoryId: z.uuid().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12),
  publishAt: z.iso.datetime().nullable(),
});
export type ArticleInput = z.infer<typeof articleInput>;

const part = (a: Pick<Article, "titleUr" | "titleEn" | "excerptUr" | "excerptEn" | "bodyUr" | "bodyEn">, l: Lang): Translatable =>
  l === "ur" ? { title: a.titleUr, excerpt: a.excerptUr, body: a.bodyUr } : { title: a.titleEn, excerpt: a.excerptEn, body: a.bodyEn };
const columns = (t: Translatable, l: Lang) => (l === "ur" ? { titleUr: t.title, excerptUr: t.excerpt, bodyUr: t.body } : { titleEn: t.title, excerptEn: t.excerpt, bodyEn: t.body });

async function freeSlug(wanted: string, id: string | null) {
  for (let n = 1; ; n++) {
    const slug = n === 1 ? wanted : `${wanted}-${n}`;
    const clash = await db().query.articles.findFirst({ columns: { id: true }, where: id ? and(eq(articles.slug, slug), ne(articles.id, id)) : eq(articles.slug, slug) });
    if (!clash) return slug;
  }
}

const aiMessage = (e: unknown) => (e instanceof AiUnavailable && /No AI key/.test(e.message) ? "No translation key is set up. Add a Gemini key in Settings, or write the translation yourself." : `Translation failed (${(e as Error).message}).`);

export async function saveArticle(raw: ArticleInput): Promise<Result<{ article: Article }>> {
  await requireAdmin();
  const parsed = articleInput.safeParse(raw);
  if (!parsed.success) return no(firstIssue(parsed.error));
  const { intent, id, publishAt, ...a } = parsed.data;
  const existing = id ? await db().query.articles.findFirst({ where: eq(articles.id, id) }) : undefined;
  if (id && !existing) return no("This article no longer exists.");
  a.bodyUr = sanitizeHtml(a.bodyUr);
  a.bodyEn = sanitizeHtml(a.bodyEn);
  // Written under the other language's tab: that language is the original, whatever the menu says.
  const written = writtenIn(a);
  if (intent !== "autosave" && written !== a.originalLang && (existing?.status !== "published" || a.bodyUr === a.bodyEn)) {
    a.originalLang = written;
    // The same text in both tabs: the other one still has to be translated.
    if (a.bodyUr === a.bodyEn) a[written === "en" ? "bodyUr" : "bodyEn"] = "";
    a.translationStatus = "none";
    // A title typed into both tabs is not a translation.
    if (a.titleUr.trim() === a.titleEn.trim()) a[written === "en" ? "titleUr" : "titleEn"] = "";
    if (a.excerptUr.trim() === a.excerptEn.trim()) a[written === "en" ? "excerptUr" : "excerptEn"] = "";
  }
  const other = otherLang(a.originalLang);
  const source = part(a, a.originalLang);

  if (intent === "autosave" && existing && existing.status !== "draft") return no("Only drafts are saved automatically.");
  if (intent === "publish" || intent === "schedule") {
    if (!source.title.trim()) return no("Not published yet. Add a title.");
    if (toBlocks(source.body).length === 0) return no("Not published yet. Write the article.");
    if (a.coverImageUrl && !a.coverAlt.trim()) return no("Not published yet. Describe the cover image (alt text).");
  }
  if (intent === "schedule" && (!publishAt || new Date(publishAt) <= new Date())) return no("Not published yet. Choose a publish time in the future.");

  const status = intent === "publish" ? "published" : intent === "schedule" ? "scheduled" : intent === "unpublish" ? "draft" : (existing?.status ?? "draft");
  const newId = id ?? crypto.randomUUID();
  const autoSlug = !slugify(a.slug) || (existing?.status !== "published" && /^article-[0-9a-f]{8}$/.test(a.slug));
  const row = {
    ...a,
    slug: await freeSlug((!autoSlug && slugify(a.slug)) || slugify(a.titleEn) || `article-${newId.slice(0, 8)}`, id),
    coverImageUrl: a.coverImageUrl || null,
    coverAlt: a.coverAlt.trim() || null,
    translationStatus: part(a, other).body ? a.translationStatus : ("none" as const),
    readingMinutes: readingMinutes(source.body),
    status,
    publishAt: publishAt ? new Date(publishAt) : null,
    publishedAt: status === "published" ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null),
  };

  // Saved before translating, so a failed translation never loses writing.
  let saved: Article;
  if (existing) saved = (await db().update(articles).set(row).where(eq(articles.id, existing.id)).returning())[0]!;
  else saved = (await db().insert(articles).values({ id: newId, ...row }).returning())[0]!;

  let warning: string | undefined;
  if (intent !== "autosave" && intent !== "unpublish" && source.body && source.title) {
    const before = existing && part(existing, a.originalLang);
    const changed = !before || before.body !== source.body || before.title !== source.title || before.excerpt !== source.excerpt;
    const missing = !part(a, other).body;
    if (missing || (changed && existing && row.translationStatus === "machine")) {
      try {
        const t = await translateArticle(source, a.originalLang, other);
        const slug = missing && autoSlug && other === "en" && existing?.status !== "published" ? await freeSlug(slugify(t.title) || saved.slug, saved.id) : saved.slug;
        saved = (await db().update(articles).set({ ...columns(t, other), translationStatus: "machine", slug }).where(eq(articles.id, saved.id)).returning())[0]!;
      } catch (e) {
        warning = `${status === "published" ? `Published in ${a.originalLang === "ur" ? "Urdu" : "English"} only` : "Saved"}. ${aiMessage(e)}`;
      }
    } else if (changed && existing && row.translationStatus === "reviewed") {
      const oldOther = part(existing, other);
      if (oldOther.body === part(a, other).body) warning = "Saved. The original changed after the translation was reviewed, so check the translation too.";
    }
  }
  if (status === "published" || existing?.status === "published") {
    revalidatePublic();
    revalidateArticle(saved.slug);
    if (existing && existing.slug !== saved.slug) revalidateArticle(existing.slug);
  }
  return { ok: true, article: saved, warning };
}

export async function translateNow(raw: Translatable & { from: Lang }): Promise<Result<{ translation: Translatable }>> {
  await requireAdmin();
  const p = z.object({ from: z.enum(["ur", "en"]), title: text(300), excerpt: text(1000), body: text(500_000) }).safeParse(raw);
  if (!p.success) return no(firstIssue(p.error));
  if (!p.data.title.trim() || !p.data.body.trim()) return no("Write a title and some text first.");
  const [tab, real] = [p.data.from, scriptOf(p.data.body)].map((l) => (l === "ur" ? "Urdu" : "English"));
  if (tab !== real) return no(`The ${tab} tab holds ${real} text. Move it to the ${real} tab, then translate.`);
  try {
    return { ok: true, translation: await translateArticle({ ...p.data, body: sanitizeHtml(p.data.body) }, p.data.from, otherLang(p.data.from)) };
  } catch (e) {
    return no(aiMessage(e));
  }
}

export async function previewBlocks(html: string): Promise<Block[]> {
  await requireAdmin();
  return toBlocks(text(500_000).parse(html));
}

export async function deleteArticle(id: string): Promise<Result> {
  await requireAdmin();
  const [gone] = await db().delete(articles).where(eq(articles.id, z.uuid().parse(id))).returning({ slug: articles.slug, status: articles.status });
  if (gone?.status === "published") {
    revalidatePublic();
    revalidateArticle(gone.slug);
  }
  revalidatePath("/backstage", "layout");
  return { ok: true };
}

/* ---------- Comments ---------- */

export async function moderate(id: string, action: "approved" | "rejected" | "delete" | "ban"): Promise<Result> {
  await requireAdmin();
  const cid = z.uuid().parse(id);
  const c = await db().query.comments.findFirst({ where: eq(comments.id, cid) });
  if (!c) return no("This comment no longer exists.");
  switch (action) {
    case "approved":
    case "rejected":
      await db().update(comments).set({ status: action }).where(eq(comments.id, cid));
      break;
    case "delete":
      await db().delete(comments).where(eq(comments.id, cid));
      break;
    case "ban":
      await setSetting("bannedIpHashes", [...new Set([...(await getBannedHashes()), c.ipHash])]);
      await db().update(comments).set({ status: "rejected" }).where(and(eq(comments.ipHash, c.ipHash), eq(comments.status, "pending")));
      await db().update(comments).set({ status: "rejected" }).where(eq(comments.id, cid));
      break;
    default:
      return no("Unknown action.");
  }
  const a = await db().query.articles.findFirst({ columns: { slug: true }, where: eq(articles.id, c.articleId) });
  if (a) revalidateArticle(a.slug);
  revalidatePath("/backstage", "layout");
  return { ok: true };
}

export async function unban(hash: string): Promise<Result> {
  await requireAdmin();
  await setSetting("bannedIpHashes", (await getBannedHashes()).filter((h) => h !== hash));
  revalidatePath("/backstage/comments");
  return { ok: true };
}

/* ---------- Categories ---------- */

export async function saveCategory(_prev: Result | null, form: FormData): Promise<Result> {
  await requireAdmin();
  const p = z.object({ id: z.union([z.literal(""), z.uuid()]), nameUr: z.string().trim().min(1, "add the Urdu name").max(80), nameEn: z.string().trim().min(1, "add the English name").max(80), slug: z.string().max(80) })
    .safeParse({ id: form.get("id") ?? "", nameUr: form.get("nameUr"), nameEn: form.get("nameEn"), slug: form.get("slug") ?? "" });
  if (!p.success) return no(firstIssue(p.error));
  const { id, nameUr, nameEn } = p.data;
  const slug = slugify(p.data.slug) || slugify(nameEn);
  if (!slug) return no("Use English letters in the address.");
  const clash = await db().query.categories.findFirst({ where: eq(categories.slug, slug) });
  if (clash && clash.id !== id) return no(`Another category already uses the address “${slug}”.`);
  if (id) await db().update(categories).set({ nameUr, nameEn, slug }).where(eq(categories.id, id));
  else await db().insert(categories).values({ nameUr, nameEn, slug });
  revalidatePublic();
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<Result> {
  await requireAdmin();
  await db().delete(categories).where(eq(categories.id, z.uuid().parse(id)));
  revalidatePublic();
  return { ok: true };
}

/* ---------- Media ---------- */

const MAX_OUT = 2 * 1024 * 1024;

export async function uploadImage(form: FormData): Promise<Result<{ url: string }>> {
  await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return no("Choose an image file.");
  if (file.size > 4 * 1024 * 1024) return no("This image is larger than 4 MB. Choose a smaller one.");
  const token = (await apiValues()).BLOB_READ_WRITE_TOKEN;
  if (!token) return no("Image storage is not set up. Add a Vercel Blob token in Settings.");
  let out: Buffer | undefined;
  try {
    const input = Buffer.from(await file.arrayBuffer());
    for (const quality of [82, 70, 55, 40]) {
      out = await sharp(input, { limitInputPixels: 60_000_000 }).rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).webp({ quality }).toBuffer();
      if (out.length <= MAX_OUT) break;
    }
  } catch {
    return no("This file could not be read as an image.");
  }
  if (!out || out.length > MAX_OUT) return no("This image is still over 2 MB after compression. Choose a smaller one.");
  const base = slugify(file.name.replace(/\.[^.]+$/, "")) || "image";
  const blob = await put(`images/${base}.webp`, out, { token, access: "public", contentType: "image/webp", addRandomSuffix: true });
  revalidatePath("/backstage/media");
  return { ok: true, url: blob.url };
}

export async function deleteImage(url: string): Promise<Result> {
  await requireAdmin();
  const u = z.url().parse(url);
  const used = await db().query.articles.findFirst({ columns: { titleEn: true, titleUr: true }, where: (t, { or, eq, like }) => or(eq(t.coverImageUrl, u), like(t.bodyUr, `%${u}%`), like(t.bodyEn, `%${u}%`)) });
  if (used) return no(`This image is used in “${used.titleEn || used.titleUr}”. Remove it there first.`);
  await del(u, { token: (await apiValues()).BLOB_READ_WRITE_TOKEN });
  revalidatePath("/backstage/media");
  return { ok: true };
}

/* ---------- Settings ---------- */

export async function saveSettings(raw: unknown): Promise<Result> {
  await requireAdmin();
  const p = settingsSchema.safeParse(raw);
  if (!p.success) return no(firstIssue(p.error));
  for (const [k, v] of Object.entries(p.data)) await setSetting(k, v);
  revalidatePublic();
  return { ok: true };
}

/* ---------- API keys ---------- */

const apiField = z.enum(Object.keys(API_FIELDS) as [ApiField, ...ApiField[]]);
const REFUSED = "The service refused this value. Copy it again and check that it is complete.";
const UNCHECKED = "could not be checked because the service did not answer. Press Test in a few minutes.";

export async function saveApiValue(rawField: ApiField, rawValue: string): Promise<Result> {
  await requireAdmin();
  const field = apiField.parse(rawField);
  const value = z.string().max(500).parse(rawValue).trim();
  if (!API_FIELDS[field].pattern.test(value)) return no(field === "BLOB_READ_WRITE_TOKEN" ? "A Blob token starts with vercel_blob_rw_." : "That does not look right. Copy it again, without spaces.");
  const check = await checkApiValue(field, value);
  if (check === "bad") return no(`Not saved. ${REFUSED}`);
  await setApiValue(field, value);
  revalidatePath("/backstage", "layout");
  return { ok: true, ...(check === "unknown" && { warning: `Saved, but it ${UNCHECKED}` }) };
}

export async function testApiValue(rawField: ApiField): Promise<Result> {
  await requireAdmin();
  const field = apiField.parse(rawField);
  const value = (await apiValues())[field];
  if (!value) return no("Nothing is saved yet.");
  const check = await checkApiValue(field, value);
  return check === "ok" ? { ok: true } : no(check === "bad" ? REFUSED : `It ${UNCHECKED}`);
}

export async function removeApiValue(rawField: ApiField): Promise<Result> {
  await requireAdmin();
  await setApiValue(apiField.parse(rawField), null);
  revalidatePath("/backstage", "layout");
  return { ok: true };
}
