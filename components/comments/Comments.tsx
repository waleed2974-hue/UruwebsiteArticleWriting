"use client";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/components/reader/i18n";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { fill } from "@/lib/lang";
import { CommentForm } from "./CommentForm";
import { CommentItem } from "./CommentItem";

export type PublicComment = { id: string; parentId: string | null; name: string; body: string; lang: "ur" | "en"; createdAt: string; pending?: boolean };

const key = (articleId: string) => `pending-comments:${articleId}`;

export function Comments({ articleId, approved }: { articleId: string; approved: PublicComment[] }) {
  const { t } = useI18n();
  const [order, setOrder] = useState<"newest" | "oldest">("newest");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [mine, setMine] = useState<PublicComment[]>([]);

  // The author's own waiting comments live in their browser until they are approved.
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key(articleId)) ?? "[]") as PublicComment[];
      const left = stored.filter((c) => !approved.some((a) => a.id === c.id));
      if (left.length !== stored.length) localStorage.setItem(key(articleId), JSON.stringify(left));
      setMine(left);
    } catch {
      setMine([]);
    }
  }, [articleId, approved]);

  const onSent = (c: PublicComment) => {
    const next = [c, ...mine];
    setReplyTo(null);
    setMine(next);
    try {
      localStorage.setItem(key(articleId), JSON.stringify(next.filter((x) => x.pending)));
    } catch {
      // Still shown until the page is closed.
    }
  };

  const { top, replies } = useMemo(() => {
    const all = [...mine, ...approved];
    const time = (c: PublicComment) => new Date(c.createdAt).getTime();
    const sign = order === "newest" ? -1 : 1;
    const top = all.filter((c) => !c.parentId).sort((a, b) => sign * (time(a) - time(b)));
    // Replies always read oldest first, like a conversation.
    const replies = all.filter((c) => c.parentId).sort((a, b) => time(a) - time(b));
    return { top, replies };
  }, [mine, approved, order]);

  const n = approved.length;
  return (
    <section aria-labelledby="comments-title" className="comments mt-16 border-t-2 border-ink pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="comments-title" className="text-2xl font-semibold">{n === 0 ? t.comments.title : n === 1 ? t.comments.one : fill(t.comments.count, { n })}</h2>
        {n > 1 && (
          <div className="w-64">
            <Segmented label={t.comments.sort} value={order} onChange={setOrder} options={[{ value: "newest", label: t.comments.newest }, { value: "oldest", label: t.comments.oldest }]} />
          </div>
        )}
      </div>
      {top.length === 0 && <p className="mt-4 text-muted">{t.comments.none}</p>}
      <ul className="mt-4">
        {top.map((c) => (
          <li key={c.id} className="border-b border-line py-5">
            <CommentItem comment={c} />
            {replies.some((r) => r.parentId === c.id) && (
              <ul className="mt-4 space-y-5 border-s-2 border-line ps-5">
                {replies.filter((r) => r.parentId === c.id).map((r) => <li key={r.id}><CommentItem comment={r} /></li>)}
              </ul>
            )}
            {!c.pending &&
              (replyTo === c.id ? (
                <div className="mt-4 border-s-2 border-accent ps-5">
                  <CommentForm articleId={articleId} parent={c} onSent={onSent} onCancel={() => setReplyTo(null)} />
                </div>
              ) : (
                <Button className="-ms-3 text-accent" onClick={() => setReplyTo(c.id)} aria-label={fill(t.comments.replyTo, { name: c.name })}>{t.comments.reply}</Button>
              ))}
          </li>
        ))}
      </ul>
      {!replyTo && <div className="mt-10"><CommentForm articleId={articleId} onSent={onSent} /></div>}
    </section>
  );
}
