import type { MetadataRoute } from "next";
import { homePath, LANGS } from "@/lib/i18n";
import { allCategories, allPublished } from "@/lib/queries";
import { abs } from "@/lib/site";

export const revalidate = 3600;

const pair = (path: string, lastModified?: Date): MetadataRoute.Sitemap =>
  LANGS.map((l) => ({ url: abs(`/${l}${path}`), lastModified, alternates: { languages: { "ur-PK": abs(`/ur${path}`), en: abs(`/en${path}`) } } }));

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, cats] = await Promise.all([allPublished(), allCategories()]);
  return [
    ...LANGS.map((l) => ({ url: abs(homePath(l)), lastModified: posts[0]?.updatedAt, alternates: { languages: { "ur-PK": abs("/"), en: abs("/en") } } })),
    ...posts.flatMap((p) => pair(`/articles/${p.slug}`, p.updatedAt)),
    ...cats.flatMap((c) => pair(`/category/${c.slug}`)),
    ...["about", "contact", "privacy", "terms"].flatMap((p) => pair(`/${p}`)),
  ];
}
