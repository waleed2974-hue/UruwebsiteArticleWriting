import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleCard } from "@/components/reader/ArticleCard";
import { Button } from "@/components/ui/button";
import { fill, getMessages, isLang } from "@/lib/i18n";
import { search } from "@/lib/queries";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: getMessages(lang).list.searchTitle, robots: { index: false, follow: true } } : {};
}

export default async function SearchPage({ params, searchParams }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.replace(/\0/g, "").trim().slice(0, 120) ?? "";
  const t = getMessages(lang);
  const posts = await search(q);
  const summary = !q ? t.list.searchHint : posts.length === 0 ? fill(t.list.noResults, { q }) : fill(posts.length === 1 ? t.list.oneResult : t.list.results, { q, n: posts.length });
  return (
    <main id="content" tabIndex={-1} className="mx-auto w-full max-w-[96rem] px-4 pb-20 pt-6 md:px-6">
      <h1 className="text-4xl font-semibold rtl:leading-[2]">{t.list.searchTitle}</h1>
      <form action={`/${lang}/search`} role="search" className="mt-6 flex max-w-2xl gap-2">
        <input key={q} type="search" name="q" defaultValue={q} aria-label={t.nav.searchPlaceholder} placeholder={t.nav.searchPlaceholder} dir="auto" maxLength={120} className="min-h-12 min-w-0 grow rounded border border-muted bg-bg px-4 text-lg placeholder:text-muted" />
        <Button type="submit" variant="solid">{t.nav.search}</Button>
      </form>
      <p role="status" className="mt-6 text-muted">{summary}</p>
      {posts.length > 0 && <h2 className="sr-only">{t.home.latest}</h2>}
      <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{posts.map((a) => <ArticleCard key={a.id} a={a} lang={lang} />)}</div>
    </main>
  );
}
