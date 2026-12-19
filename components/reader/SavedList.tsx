"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { readBookmarks, type Bookmark } from "./bookmarks";
import { useI18n } from "./i18n";

export function SavedList() {
  const { lang, t } = useI18n();
  const [items, setItems] = useState<Bookmark[]>([]);
  useEffect(() => setItems(readBookmarks()), []);
  if (!items.length) return null;
  return (
    <section aria-labelledby="saved" className="mt-16">
      <h2 id="saved" className="text-2xl font-semibold">{t.home.saved}</h2>
      <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">
        {items.slice(0, 10).map((b) => {
          const own = lang === "ur" ? b.titleUr : b.titleEn;
          return (
            <li key={b.slug} className="border-b border-line">
              <Link href={`/${lang}/articles/${b.slug}`} className="flex min-h-12 items-center py-2 text-accent hover:underline" lang={own ? lang : undefined} dir="auto">{own || b.titleUr || b.titleEn}</Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
