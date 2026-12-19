import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/ads/AdSlot";
import { Comments } from "@/components/comments/Comments";
import { ArticleBody } from "@/components/reader/ArticleBody";
import { RailList, ReadingTime } from "@/components/reader/ArticleCard";
import { OnDemandTranslation } from "@/components/reader/OnDemandTranslation";
import { ArticleEffects } from "@/components/reader/ReaderEffects";
import { ReaderToolbar } from "@/components/reader/ReaderToolbar";
import { toBlocks } from "@/lib/articleBody";
import { dirOf, formatDate, getMessages, homePath, isLang, otherLang, type Lang } from "@/lib/i18n";
import { localized } from "@/lib/localized";
import { approvedComments, articleBySlug, latest, popular } from "@/lib/queries";
import { adsenseClient, getSettings } from "@/lib/settings";
import { withoutCopy } from "@/lib/original";
import type { AdSlotName } from "@/lib/settingsSchema";
import { abs } from "@/lib/site";

type Props = { params: Promise<{ lang: string; slug: string }> };

export const revalidate = 3600;
export const generateStaticParams = async () => (await latest(50)).map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const row = isLang(lang) ? await articleBySlug(slug) : null;
  if (!row || !isLang(lang)) return {};
  const t = localized(row.article, lang);
  const missing = !(lang === "ur" ? row.article.bodyUr : row.article.bodyEn);
  const url = `/${lang}/articles/${slug}`;
  return {
    title: t.title,
    description: t.excerpt,
    alternates: { canonical: url, languages: { "ur-PK": `/ur/articles/${slug}`, en: `/en/articles/${slug}`, "x-default": `/${row.article.originalLang}/articles/${slug}` } },
    openGraph: { type: "article", title: t.title, description: t.excerpt, url, locale: lang === "ur" ? "ur_PK" : "en_GB", publishedTime: row.article.publishedAt?.toISOString(), modifiedTime: row.article.updatedAt.toISOString(), tags: row.article.tags },
    twitter: { card: "summary_large_image", title: t.title, description: t.excerpt },
    ...(missing && { robots: { index: false } }),
  };
}

export default async function ArticlePage({ params }: Props) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const row = await articleBySlug(slug);
  if (!row) notFound();
  const a = withoutCopy(row.article);
  const { category } = row;
  const t = getMessages(lang);
  const text = localized(a, lang);
  const body = lang === "ur" ? a.bodyUr : a.bodyEn;
  const [recentAll, pop, comments, settings] = await Promise.all([latest(7), popular(6, a.id), approvedComments(a.id), getSettings()]);
  const recent = recentAll.filter((r) => r.id !== a.id).slice(0, 6);

  const client = adsenseClient(settings);
  const slot = settings.slots;
  const slotOn = (n: AdSlotName) => process.env.NEXT_PUBLIC_ADS_ENABLED === "true" && Boolean(client && slot[n].on && slot[n].id);
  const ad = { client, label: t.ads.label };
  const categoryName = category && (lang === "ur" ? category.nameUr : category.nameEn);
  const name = lang === "ur" ? settings.siteNameUr : settings.siteNameEn;
  const url = abs(`/${lang}/articles/${slug}`);

  const crumbs = [{ name: t.nav.home, item: abs(homePath(lang)) }, ...(category ? [{ name: categoryName, item: abs(`/${lang}/category/${category.slug}`) }] : []), { name: text.title, item: url }];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article", headline: text.title, description: text.excerpt, inLanguage: lang, datePublished: a.publishedAt, dateModified: a.updatedAt, mainEntityOfPage: url,
        image: [a.coverImageUrl ? new URL(a.coverImageUrl, abs("/")).href : `${url}/opengraph-image`],
        author: { "@type": "Organization", name, url: abs("/") }, publisher: { "@type": "Organization", name }, articleSection: categoryName ?? undefined, keywords: a.tags.join(", ") || undefined,
      },
      { "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, ...c })) },
    ],
  };

  return (
    <div className={`reader-grid w-full pb-16 ${slotOn("left-rail") ? "with-ads" : ""}`}>
      {slotOn("left-rail") && (
        <div className="rail-ads"><AdSlot {...ad} slotId={slot["left-rail"].id} format="vertical" width={160} minHeight={600} /></div>
      )}
      <main id="content" tabIndex={-1} className="min-w-0">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <article data-article>
          <header className="reader-head pb-6 pt-2 md:pt-6">
            <nav aria-label={t.article.breadcrumb} className="text-base text-muted">
              <ol className="flex flex-wrap gap-x-5">
                <li><Link href={homePath(lang)} className="inline-flex min-h-11 items-center hover:underline">{t.nav.home}</Link></li>
                {category && <li><Link href={`/${lang}/category/${category.slug}`} className="inline-flex min-h-11 items-center hover:underline">{categoryName}</Link></li>}
              </ol>
            </nav>
            <h1 lang={text.lang} dir={dirOf(text.lang)} className="title text-[2.1em] font-bold wrap-break-word md:text-[2.6em]">{text.title}</h1>
            <p className="mt-3 flex flex-wrap gap-x-5 text-base text-muted">
              {a.publishedAt && <time dateTime={a.publishedAt.toISOString()}>{formatDate(a.publishedAt, lang)}</time>}
              <ReadingTime minutes={a.readingMinutes} lang={lang} />
            </p>
            {body && lang !== a.originalLang && a.translationStatus === "machine" && <MachineNotice lang={lang} slug={slug} />}
            {a.coverImageUrl && (
              <div className="relative mt-6 aspect-[2/1] bg-surface">
                <Image src={a.coverImageUrl} alt={a.coverAlt ?? ""} fill priority fetchPriority="high" sizes="(min-width: 1280px) 46rem, 100vw" className="object-cover" />
              </div>
            )}
          </header>
          <ReaderToolbar article={{ slug, titleUr: a.titleUr, titleEn: a.titleEn }} title={text.title} />
          <div className="pt-8">
            {body ? (
              <ArticleBody blocks={toBlocks(body)} lang={lang} playLabel={t.tts.from} inArticleAd={slotOn("in-article") && <AdSlot {...ad} slotId={slot["in-article"].id} format="fluid" minHeight={250} className="my-8" />} />
            ) : (
              <div className="reader-head"><OnDemandTranslation id={a.id} /></div>
            )}
          </div>
          {a.tags.length > 0 && (
            <div className="reader-head mt-8 !text-base">
              <h2 className="sr-only">{t.article.tags}</h2>
              <ul className="flex flex-wrap gap-2">
                {a.tags.map((g) => <li key={g}><Link href={`/${lang}/search?q=${encodeURIComponent(g)}`} rel="nofollow" prefetch={false} dir="auto" className="inline-flex min-h-11 items-center rounded-full border border-line px-4 hover:border-accent">{g}</Link></li>)}
              </ul>
            </div>
          )}
          <ArticleEffects id={a.id} />
        </article>
        <div className="reader-head !text-base">
          {slotOn("below-article") && <AdSlot {...ad} slotId={slot["below-article"].id} format="auto" minHeight={280} className="ad-below mt-10" />}
          <Comments articleId={a.id} approved={comments.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }))} />
        </div>
      </main>
      <aside aria-label={t.article.recent} className="rail-end space-y-10 md:pt-8">
        <RailList id="recent" title={t.article.recent} items={recent} lang={lang} />
        <RailList id="popular" title={t.article.popular} items={pop} lang={lang} />
        {slotOn("left-rail") && <div className="rail-only-tablet"><AdSlot {...ad} slotId={slot["left-rail"].id} format="vertical" width={160} minHeight={600} /></div>}
        {slotOn("right-rail") && <div className="rail-only-wide rail-sticky"><AdSlot {...ad} slotId={slot["right-rail"].id} format="rectangle" width={300} minHeight={250} /></div>}
      </aside>
    </div>
  );
}

function MachineNotice({ lang, slug }: { lang: Lang; slug: string }) {
  const t = getMessages(lang);
  return (
    <p className="mt-4 flex flex-wrap items-center gap-x-4 border-s-4 border-nuqta ps-4 text-base" data-testid="machine-notice">
      {t.article.machine}
      <Link href={`/${otherLang(lang)}/articles/${slug}`} className="inline-flex min-h-11 items-center text-accent underline underline-offset-4">{t.article.original}</Link>
    </p>
  );
}
