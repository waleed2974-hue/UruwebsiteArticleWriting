import { articleOgImage } from "@/lib/ogImage";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  return articleOgImage(lang === "ur" ? "ur" : "en", slug);
}
