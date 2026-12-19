"use client";
import { Button } from "@/components/ui/button";
import { moderate, unban } from "@/lib/admin/actions";
import { when } from "./bits";
import { useRun } from "./useRun";

type Row = { id: string; parentId: string | null; name: string; body: string; status: string; ipHash: string; createdAt: Date; articleId: string; titleUr: string; titleEn: string };

export function ModerationQueue({ rows, banned }: { rows: Row[]; banned: string[] }) {
  const { busy, error, run } = useRun();
  return (
    <>
      <p role="alert" className="text-danger">{error}</p>
      {!rows.length && <p className="py-12 text-muted">No comments here.</p>}
      <ul>
        {rows.map((c) => (
          <li key={c.id} className="border-b border-line py-5" data-testid="queue-item">
            <p className="text-sm text-muted">
              <strong className="text-base text-ink" dir="auto">{c.name}</strong> {c.parentId ? "replied" : "commented"} on <a href={`/articles/${c.articleId}/edit`} className="text-accent underline" dir="auto">{c.titleEn || c.titleUr}</a>, {when(c.createdAt)}
            </p>
            <p dir="auto" className="mt-2 max-w-[75ch] whitespace-pre-line wrap-anywhere">{c.body}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {c.status !== "approved" && <Button variant="solid" disabled={busy} onClick={() => run(() => moderate(c.id, "approved"))}>Approve</Button>}
              {c.status !== "rejected" && <Button variant="outline" disabled={busy} onClick={() => run(() => moderate(c.id, "rejected"))}>Reject</Button>}
              <Button variant="danger" disabled={busy} onClick={() => confirm("Delete this comment and its replies? This cannot be undone.") && run(() => moderate(c.id, "delete"))}>Delete</Button>
              {!banned.includes(c.ipHash) && <Button variant="danger" disabled={busy} onClick={() => confirm("Block this visitor? Their waiting comments are rejected and new ones are ignored.") && run(() => moderate(c.id, "ban"))}>Block visitor</Button>}
            </div>
          </li>
        ))}
      </ul>
      {banned.length > 0 && (
        <section aria-labelledby="banned" className="mt-10">
          <h2 id="banned" className="text-xl font-semibold">Blocked visitors</h2>
          <ul>{banned.map((h) => <li key={h} className="flex items-center gap-4 border-b border-line py-1"><code>{h.slice(0, 16)}</code><Button disabled={busy} onClick={() => run(() => unban(h))} aria-label={`Unblock ${h.slice(0, 16)}`}>Unblock</Button></li>)}</ul>
        </section>
      )}
    </>
  );
}
