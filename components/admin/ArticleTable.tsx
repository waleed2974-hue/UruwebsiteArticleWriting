"use client";
import { Button } from "@/components/ui/button";
import { deleteArticle } from "@/lib/admin/actions";
import type { Lang } from "@/lib/lang";
import { STATUS, Title, when } from "./bits";
import { useRun } from "./useRun";

type Row = { id: string; slug: string; titleUr: string; titleEn: string; originalLang: Lang; status: keyof typeof STATUS; translationStatus: string; viewCount: number; publishAt: Date | null; publishedAt: Date | null; updatedAt: Date };
const TRANSLATION: Record<string, string> = { none: "Missing", machine: "Machine", reviewed: "Reviewed" };

export function ArticleTable({ rows }: { rows: Row[] }) {
  const { busy, error, run } = useRun();
  if (!rows.length) return <p className="py-12 text-muted">No articles match. Clear the filters, or write a new one.</p>;
  return (
    <div className="mt-6 overflow-x-auto">
      <p role="alert" className="text-danger">{error}</p>
      <table>
        <thead><tr><th scope="col">Title</th><th scope="col">Language</th><th scope="col">Status</th><th scope="col">Translation</th><th scope="col">Views</th><th scope="col">Date</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id}>
              <td className="min-w-64"><a href={`/articles/${a.id}/edit`} className="text-accent hover:underline"><Title a={a} /></a></td>
              <td>{a.originalLang === "ur" ? "Urdu" : "English"}</td>
              <td>{STATUS[a.status]}</td>
              <td>{TRANSLATION[a.translationStatus]}</td>
              <td className="tabular-nums">{a.viewCount}</td>
              <td className="whitespace-nowrap">{when(a.status === "scheduled" ? a.publishAt : (a.publishedAt ?? a.updatedAt))}</td>
              <td>
                <Button variant="danger" disabled={busy} aria-label={`Delete ${a.titleEn || a.titleUr || "untitled article"}`} onClick={() => confirm("Delete this article and its comments? This cannot be undone.") && run(() => deleteArticle(a.id))}>Delete</Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
