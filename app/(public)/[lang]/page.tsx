import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleCard, CategoryNav, ReadingTime } from "@/components/reader/ArticleCard";
import { SavedList } from "@/components/reader/SavedList";
import { dirOf, formatDate, getMessages, homePath, isLang, otherLang, type Lang } from "@/lib/i18n";
import { localized } from "@/lib/localized";
import { allCategories, latest, type Card } from "@/lib/queries";
import { getSettings } from "@/lib/settings";

type Props = { params: Promise<{ lang: string }> };
export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return { alternates: { canonical: homePath(lang), languages: { "ur-PK": "/", en: "/en", "x-default": "/" }, types: { "application/rss+xml": `/${lang}/rss.xml` } } };
}

export default async function Home({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getMessages(lang);
  const [posts, cats, s] = await Promise.all([latest(13), allCategories(), getSettings()]);
  const [first, ...rest] = posts;
  return (
    <main id="content" tabIndex={-1}>
      <h1 className="sr-only">{lang === "ur" ? s.siteNameUr : s.siteNameEn}</h1>
      {first && <Hero a={first} lang={lang} />}
      <div className="mx-auto max-w-[96rem] px-4 pb-20 pt-8 md:px-6">
        <CategoryNav cats={cats} lang={lang} />
        {!first && <p className="py-24 text-lg text-muted">{t.home.empty}</p>}
        {rest.length > 0 && (
          <section aria-labelledby="latest" className="mt-12">
            <h2 id="latest" className="text-2xl font-semibold">{t.home.latest}</h2>
            <div className="mt-6 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((a) => <ArticleCard key={a.id} a={a} lang={lang} />)}
            </div>
          </section>
        )}
        <SavedList />
      </div>
    </main>
  );
}

/** The day's article, with its title in both scripts. Each title opens that language's version. */
function Hero({ a, lang }: { a: Card; lang: Lang }) {
  const t = getMessages(lang);
  const own = localized(a, lang);
  const other = otherLang(lang);
  const second = localized(a, other);
  return (
    <section aria-label={t.home.featured} className="bg-hero text-hero-ink [--nuqta:var(--hero-nuqta)] [&_:focus-visible]:outline-hero-ink">
      <div className="mx-auto grid max-w-[96rem] items-center gap-x-12 gap-y-8 px-4 py-10 md:px-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:py-16">
        <div>
          <p>{t.home.featured}{lang === "ur" ? "،" : ","} {formatDate(a.publishedAt, lang)}</p>
          <h2 lang={own.lang} dir={dirOf(own.lang)} className="title mt-3 text-5xl font-bold lg:text-7xl">
            <Link href={`/${lang}/articles/${a.slug}`} className="hover:underline hover:decoration-2 hover:underline-offset-8">{own.title}</Link>
          </h2>
          {second.lang !== own.lang && (
            <p lang={second.lang} className="title mt-4 text-2xl lg:text-3xl">
              <Link href={`/${other}/articles/${a.slug}`} hrefLang={other} dir={dirOf(second.lang)} className="inline-block py-1 underline decoration-1 underline-offset-[0.35em] hover:decoration-2">{second.title}</Link>
            </p>
          )}
          <p lang={own.lang} dir={dirOf(own.lang)} className="mt-6 max-w-[60ch] text-lg">{own.excerpt}</p>
          <p className="mt-5"><ReadingTime minutes={a.readingMinutes} lang={lang} /></p>
        </div>
        {a.coverImageUrl && (
          <div className="relative aspect-[4/3] lg:aspect-[5/4]">
            <Image src={a.coverImageUrl} alt={a.coverAlt ?? ""} fill priority fetchPriority="high" sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
          </div>
        )}
      </div>
    </section>
  );
}
