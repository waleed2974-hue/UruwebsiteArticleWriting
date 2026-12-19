import "server-only";
import type { Lang } from "./i18n";
import { localized } from "./localized";
import { latest } from "./queries";
import { getSettings } from "./settings";
import { abs } from "./site";

const esc = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** One language, or both when `langs` has two entries. */
export async function rssResponse(langs: Lang[], self: string) {
  const [items, s] = await Promise.all([latest(30), getSettings()]);
  const ur = langs[0] === "ur";
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${esc(ur ? s.siteNameUr : s.siteNameEn)}</title>
<link>${abs(ur ? "/" : "/en")}</link>
<description>${esc(ur ? s.taglineUr : s.taglineEn)}</description>
<language>${langs.length === 1 && !ur ? "en" : "ur"}</language>
<atom:link href="${abs(self)}" rel="self" type="application/rss+xml"/>
${items
  .flatMap((a) =>
    langs.map((l) => {
      const t = localized(a, l);
      if (t.lang !== l) return "";
      const url = abs(`/${l}/articles/${a.slug}`);
      return `<item><title>${esc(t.title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${new Date(a.publishedAt ?? 0).toUTCString()}</pubDate><description>${esc(t.excerpt)}</description></item>`;
    }),
  )
  .filter(Boolean)
  .join("\n")}
</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
