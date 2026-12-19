"use client";
export type Bookmark = { slug: string; titleUr: string; titleEn: string };
const KEY = "bookmarks";

export function readBookmarks(): Bookmark[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? (v as Bookmark[]) : [];
  } catch {
    return [];
  }
}
export function toggleBookmark(b: Bookmark) {
  const list = readBookmarks();
  const had = list.some((x) => x.slug === b.slug);
  localStorage.setItem(KEY, JSON.stringify(had ? list.filter((x) => x.slug !== b.slug) : [b, ...list].slice(0, 200)));
  return !had;
}
