"use client";
import { Fragment, useState } from "react";
import { useI18n } from "@/components/reader/i18n";
import { announce } from "@/components/reader/settings-store";
import { Button } from "@/components/ui/button";
import { formatDate, otherLang } from "@/lib/lang";
import type { PublicComment } from "./Comments";

/** Plain text with web addresses linked. React escapes everything else. */
function Linked({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]۔،])/g).map((part, i) =>
    i % 2 ? <a key={i} href={part} rel="nofollow ugc noopener" target="_blank" className="text-accent underline break-all">{part}</a> : <Fragment key={i}>{part}</Fragment>,
  );
}

export function CommentItem({ comment: c }: { comment: PublicComment }) {
  const { lang, t } = useI18n();
  const [translated, setTranslated] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  const translate = async () => {
    if (translated) return setShow(!show);
    setState("busy");
    try {
      const res = await fetch("/api/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "comment", id: c.id }) });
      if (!res.ok) throw new Error();
      setTranslated(((await res.json()) as { text: string }).text);
      setShow(true);
      setState("idle");
    } catch {
      setState("failed");
      announce(t.comments.err.translate);
    }
  };
  const shownLang = show ? otherLang(c.lang) : c.lang;
  return (
    <div data-testid="comment">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <strong dir="auto">{c.name}</strong>
        <time dateTime={c.createdAt} className="text-sm text-muted">{formatDate(c.createdAt, lang)}</time>
        {c.pending && <span className="rounded bg-mark px-2 text-sm text-[var(--on-mark)]">{t.comments.pending}</span>}
      </p>
      <p lang={shownLang} dir="auto" className="mt-1 whitespace-pre-line wrap-anywhere"><Linked text={show && translated ? translated : c.body} /></p>
      {!c.pending && <Button className="-ms-3 text-accent" onClick={translate} disabled={state === "busy"}>{show ? t.comments.original : t.comments.translate}</Button>}
      {state === "failed" && <p className="text-sm text-danger">{t.comments.err.translate}</p>}
    </div>
  );
}
