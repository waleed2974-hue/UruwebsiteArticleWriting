import type { Metadata } from "next";
import Link from "next/link";
import { ArticleTable } from "@/components/admin/ArticleTable";
import { STATUS } from "@/components/admin/bits";
import { Button } from "@/components/ui/button";
import { listArticles, PER_PAGE } from "@/lib/admin/data";
import { requireAdminPage } from "@/lib/requireAdmin";

export const metadata: Metadata = { title: "Articles" };
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Articles({ searchParams }: Props) {
  await requireAdminPage();
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? sp[k] : "");
  const f = { q: get("q").trim().slice(0, 100), status: get("status"), lang: get("lang"), page: Math.max(1, Math.trunc(Number(get("page"))) || 1) };
  const { rows, total } = await listArticles(f);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const link = (page: number) => `/articles?${new URLSearchParams({ q: f.q, status: f.status, lang: f.lang, page: String(page) })}`;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Articles</h1>
        <Button asChild variant="solid"><Link href="/articles/new">Write an article</Link></Button>
      </div>
      <form className="mt-6 flex flex-wrap items-end gap-3">
        <label className="grow">Search titles<input name="q" type="search" defaultValue={f.q} dir="auto" className="field mt-1" /></label>
        <label>Status<select name="status" defaultValue={f.status} className="field mt-1"><option value="">All</option>{Object.entries(STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Written in<select name="lang" defaultValue={f.lang} className="field mt-1"><option value="">Either</option><option value="ur">Urdu</option><option value="en">English</option></select></label>
        <Button type="submit" variant="outline">Filter</Button>
      </form>
      <ArticleTable rows={rows} />
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-3">
          {f.page > 1 && <Button asChild variant="outline"><a href={link(f.page - 1)}>Previous</a></Button>}
          <span>Page {f.page} of {pages}</span>
          {f.page < pages && <Button asChild variant="outline"><a href={link(f.page + 1)}>Next</a></Button>}
        </nav>
      )}
    </>
  );
}
