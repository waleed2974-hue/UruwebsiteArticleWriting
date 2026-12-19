import "server-only";
import { join } from "node:path";
import sharp from "sharp";
import { localized } from "./localized";
import { articleBySlug } from "./queries";
import { getSettings } from "./settings";

const W = 1200;
const H = 630;
const FONT = { ur: { file: "NotoNastaliqUrdu.ttf", family: "Noto Nastaliq Urdu" }, en: { file: "Literata.ttf", family: "Literata" } } as const;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function line(text: string, lang: "ur" | "en", size: number, color: string, maxHeight: number) {
  const f = FONT[lang];
  // Pango shapes Nastaliq correctly, which next/og's renderer cannot do.
  for (let px = size; ; px = Math.round(px * 0.85)) {
    const { data, info } = await sharp({ text: { text: `<span foreground="${color}">${esc(text)}</span>`, font: `${f.family} ${px}`, fontfile: join(process.cwd(), "assets/fonts", f.file), width: W - 160, align: lang === "ur" ? "right" : "left", rgba: true, dpi: 72, wrap: "word" } }).png().toBuffer({ resolveWithObject: true });
    if (info.height <= maxHeight || px < 30) return { data, width: info.width, height: info.height };
  }
}

export async function articleOgImage(lang: "ur" | "en", slug: string) {
  const [row, s] = await Promise.all([articleBySlug(slug), getSettings()]);
  const t = row ? localized(row.article, lang) : { title: lang === "ur" ? s.siteNameUr : s.siteNameEn, lang };
  const site = lang === "ur" ? s.siteNameUr : s.siteNameEn;
  const [title, name] = await Promise.all([line(t.title, t.lang, t.lang === "ur" ? 92 : 84, "#ffffff", 380), line(site, lang, 34, "#f2b632", 90)]);
  const x = (w: number, l: "ur" | "en") => (l === "ur" ? W - 80 - w : 80);
  const nuqtas = Array.from({ length: Math.min(row?.article.readingMinutes ?? 3, 10) }, (_, i) => {
    const cx = lang === "ur" ? W - 92 - i * 34 : 92 + i * 34;
    return `<path d="M${cx} 64l12 12-12 12-12-12z" fill="#f2b632"/>`;
  }).join("");
  const png = await sharp({ create: { width: W, height: H, channels: 3, background: "#1b3a8c" } })
    .composite([
      { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${nuqtas}</svg>`) },
      { input: title.data, left: x(title.width, t.lang), top: Math.max(110, Math.round((H - 60 - title.height) / 2)) },
      { input: name.data, left: x(name.width, lang), top: H - 50 - name.height },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
