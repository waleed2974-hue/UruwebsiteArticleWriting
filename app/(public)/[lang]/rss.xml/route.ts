import { notFound } from "next/navigation";
import { isLang, LANGS } from "@/lib/i18n";
import { rssResponse } from "@/lib/rss";

export const revalidate = 3600;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export async function GET(_req: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return rssResponse([lang], `/${lang}/rss.xml`);
}
