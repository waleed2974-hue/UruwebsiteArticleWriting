"use client";
import { useId, useState, type FormEvent } from "react";
import { useI18n } from "@/components/reader/i18n";
import { Button } from "@/components/ui/button";
import { Turnstile, turnstileKey } from "@/components/ui/turnstile";
import { detectLang, fill } from "@/lib/lang";
import type { PublicComment } from "./Comments";

const MAX = 2000;

export function CommentForm({ articleId, parent, onSent, onCancel }: { articleId: string; parent?: PublicComment; onSent: (c: PublicComment) => void; onCancel?: () => void }) {
  const { lang, t } = useI18n();
  const id = useId();
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    if (name.trim().length < 2 || !body.trim()) return setMsg({ ok: false, text: t.comments.err.invalid });
    if (turnstileKey && !token) return setMsg({ ok: false, text: t.comments.err.bot });
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/comments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ articleId, parentId: parent?.id, name, body, website, turnstile: token }) });
      const data = (await res.json()) as { id?: string; status?: string; error?: string };
      if (!res.ok || !data.id) {
        const err = t.comments.err;
        setMsg({ ok: false, text: data.error === "rate" ? err.rate : data.error === "bot" ? err.bot : data.error === "invalid" ? err.invalid : err.server });
      } else {
        const pending = data.status !== "approved";
        setBody("");
        setMsg({ ok: true, text: pending ? t.comments.sent : t.comments.live });
        onSent({ id: data.id, parentId: parent?.id ?? null, name: name.trim(), body: body.trim(), lang: detectLang(body), createdAt: new Date().toISOString(), pending });
      }
    } catch {
      setMsg({ ok: false, text: t.comments.err.server });
    }
    setToken("");
    setAttempt((a) => a + 1);
    setBusy(false);
  };

  const field = "w-full rounded border border-muted bg-bg px-3 py-2 text-ink";
  return (
    <form onSubmit={submit} onFocus={() => setStarted(true)} className="space-y-4" noValidate aria-labelledby={`${id}t`}>
      <h3 id={`${id}t`} className="text-xl font-semibold">{parent ? fill(t.comments.replyTo, { name: parent.name }) : t.comments.write}</h3>
      <p className="text-sm text-muted">{t.comments.rules}</p>
      <div>
        <label htmlFor={`${id}n`} className="mb-1 block">{t.comments.name}</label>
        <input id={`${id}n`} className={`${field} min-h-11 max-w-sm`} dir="auto" autoComplete="name" required minLength={2} maxLength={50} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <label htmlFor={`${id}b`} className="mb-1 block">{t.comments.body}</label>
        <textarea id={`${id}b`} className={field} dir="auto" rows={5} required maxLength={MAX} value={body} onChange={(e) => setBody(e.target.value)} aria-describedby={`${id}c`} />
        <p id={`${id}c`} className="text-sm text-muted">{fill(t.comments.left, { n: MAX - body.length })}</p>
      </div>
      <div aria-hidden className="hidden">
        <label>{t.comments.robot}<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <Turnstile lang={lang} active={started} resetKey={attempt} onToken={setToken} />
      <div role="status" aria-live="polite">{msg && <p className={msg.ok ? "font-semibold" : "font-semibold text-danger"}>{msg.text}</p>}</div>
      <div className="flex gap-2">
        <Button type="submit" variant="solid" disabled={busy}>{busy ? t.comments.sending : t.comments.send}</Button>
        {onCancel && <Button onClick={onCancel}>{t.comments.cancel}</Button>}
      </div>
    </form>
  );
}
