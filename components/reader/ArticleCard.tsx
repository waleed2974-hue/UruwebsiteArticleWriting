import Image from "next/image";
import Link from "next/link";
import { dirOf, fill, getMessages, type Lang } from "@/lib/i18n";
import { localized } from "@/lib/localized";
import type { Card } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Reading length in nuqtas, the rhombic dots calligraphers measure Nastaliq with: one per minute. */
export function ReadingTime({ minutes, lang, className }: { minutes: number; lang: Lang; className?: string }) {
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-3", className)}>
      <span aria-hidden className="inline-flex gap-1.5 text-nuqta">
        {Array.from({ length: Math.min(minutes, 10) }, (_, i) => <span key={i} className="nuqta" />)}
      </span>
      <span>{fill(getMessages(lang).article.minutes, { n: minutes })}</span>
    </span>
  );
}

export function ArticleCard({ a, lang, priority }: { a: Card; lang: Lang; priority?: boolean }) {
  const t = localized(a, lang);
  return (
    <article className="group relative">
      {a.coverImageUrl && (
        <div className="relative mb-3 aspect-[3/2] overflow-hidden bg-surface">
          <Image src={a.coverImageUrl} alt={a.coverAlt ?? ""} fill priority={priority} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" className="object-cover" />
        </div>
      )}
      <h3 lang={t.lang} dir={dirOf(t.lang)} className="title text-2xl font-semibold">
        <Link href={`/${lang}/articles/${a.slug}`} className="after:absolute after:inset-0 group-hover:underline focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-accent">{t.title}</Link>
      </h3>
      <p lang={t.lang} dir={dirOf(t.lang)} className="mt-1 line-clamp-3 text-muted">{t.excerpt}</p>
      <p className="mt-2 text-sm text-muted"><ReadingTime minutes={a.readingMinutes} lang={lang} /></p>
    </article>
  );
}

/** Compact list for the side rail. */
export function RailList({ id, title, items, lang }: { id: string; title: string; items: Card[]; lang: Lang }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="border-b-2 border-ink pb-1 text-lg font-semibold">{title}</h2>
      <ul>
        {items.map((a) => {
          const t = localized(a, lang);
          return (
            <li key={a.id} className="border-b border-line">
              <Link href={`/${lang}/articles/${a.slug}`} className="flex items-center gap-3 py-3 hover:underline">
                {a.coverImageUrl && <Image src={a.coverImageUrl} alt="" width={64} height={64} className="size-16 shrink-0 object-cover" />}
                <span className="min-w-0">
                  <span lang={t.lang} dir={dirOf(t.lang)} className="block">{t.title}</span>
                  <span className="text-sm text-muted">{fill(getMessages(lang).article.minutes, { n: a.readingMinutes })}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function CategoryNav({ cats, lang, active }: { cats: { slug: string; nameUr: string; nameEn: string }[]; lang: Lang; active?: string }) {
  if (!cats.length) return null;
  return (
    <nav aria-label={getMessages(lang).nav.categories} className="flex flex-wrap gap-2">
      {cats.map((c) => (
        <Link key={c.slug} href={`/${lang}/category/${c.slug}`} aria-current={c.slug === active ? "page" : undefined} className={cn("inline-flex min-h-11 items-center rounded-full border px-5", c.slug === active ? "border-accent bg-accent text-on-accent" : "border-line hover:border-accent")}>
          {lang === "ur" ? c.nameUr : c.nameEn}
        </Link>
      ))}
    </nav>
  );
}
