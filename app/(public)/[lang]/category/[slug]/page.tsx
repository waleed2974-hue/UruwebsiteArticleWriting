import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleCard, CategoryNav } from "@/components/reader/ArticleCard";
import { getMessages, isLang } from "@/lib/i18n";
import { allCategories, byCategory, categoryBySlug } from "@/lib/queries";

type Props = { params: Promise<{ lang: string; slug: string }> };
export const revalidate = 3600;
export const generateStaticParams = async () => (await allCategories()).map((c) => ({ slug: c.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const c = await categoryBySlug(slug);
  if (!c) return {};
  return { title: lang === "ur" ? c.nameUr : c.nameEn, alternates: { canonical: `/${lang}/category/${slug}`, languages: { "ur-PK": `/ur/category/${slug}`, en: `/en/category/${slug}` } } };
}

export default async function CategoryPage({ params }: Props) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const c = await categoryBySlug(slug);
  if (!c) notFound();
  const [posts, cats] = await Promise.all([byCategory(c.id), allCategories()]);
  const t = getMessages(lang);
  return (
    <main id="content" tabIndex={-1} className="mx-auto w-full max-w-[96rem] px-4 pb-20 pt-6 md:px-6">
      <h1 className="text-4xl font-semibold rtl:leading-[2]">{lang === "ur" ? c.nameUr : c.nameEn}</h1>
      <div className="mt-6"><CategoryNav cats={cats} lang={lang} active={slug} /></div>
      {posts.length === 0 ? (
        <p className="py-16 text-muted">{t.list.empty}</p>
      ) : (
        <>
          <h2 className="sr-only">{t.home.latest}</h2>
          <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{posts.map((a, i) => <ArticleCard key={a.id} a={a} lang={lang} priority={i === 0} />)}</div>
        </>
      )}
    </main>
  );
}
