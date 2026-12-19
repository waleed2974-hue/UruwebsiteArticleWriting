"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { removeApiValue, saveApiValue, testApiValue } from "@/lib/admin/actions";
import type { ApiField, ApiStatus } from "@/lib/apiKeys";
import { useRun } from "./useRun";

const FIELDS: { id: ApiField; label: string; use: string; link?: [string, string]; normal?: string }[] = [
  { id: "GEMINI_API_KEY", label: "Gemini API key", use: "Translates articles and explains words.", link: ["Get a key from Google AI Studio", "https://aistudio.google.com/apikey"] },
  { id: "GEMINI_MODEL", label: "Gemini model", use: "Leave this alone unless Google retires the model.", normal: "gemini-flash-latest" },
  { id: "GROQ_API_KEY", label: "Groq API key", use: "Optional. Used when Gemini fails or has no key.", link: ["Get a key from Groq", "https://console.groq.com/keys"] },
  { id: "GROQ_MODEL", label: "Groq model", use: "Leave this alone unless Groq retires the model.", normal: "openai/gpt-oss-120b" },
  { id: "BLOB_READ_WRITE_TOKEN", label: "Vercel Blob token", use: "Stores the images you upload.", link: ["Open Vercel storage", "https://vercel.com/dashboard/stores"] },
];

export function ApiKeys({ status, fixed }: { status: ApiStatus; fixed: { name: string; use: string; on: boolean }[] }) {
  return (
    <section aria-labelledby="api-keys" className="mt-6 max-w-3xl">
      <h2 id="api-keys" className="text-xl font-semibold">API keys</h2>
      <p className="mt-1 text-muted">Keys are stored encrypted and work as soon as you save them. A saved key is never shown again, only its last four characters.</p>
      <div className="mt-2 divide-y divide-line border-b border-line">
        {FIELDS.map((f) => <Row key={f.id} {...f} now={status[f.id]} />)}
      </div>
      <h3 className="mt-6 font-semibold">Set on the server</h3>
      <p className="mt-1 text-muted">These are needed before the dashboard can open, or could lock you out if entered wrongly. Set them in .env.local on your computer, or in Vercel&rsquo;s environment variables, then build again.</p>
      <ul className="mt-2 space-y-1">
        {fixed.map((x) => <li key={x.name}>{x.name}: <span className="font-semibold">{x.on ? "set" : "not set"}</span>. <span className="text-muted">{x.use}</span></li>)}
      </ul>
    </section>
  );
}

function Row({ id, label, use, link, normal, now }: (typeof FIELDS)[number] & { now: ApiStatus[ApiField] }) {
  const [value, setValue] = useState("");
  const [done, setDone] = useState("");
  const { busy, error, run } = useRun();
  const secret = !normal;
  const ending = now.hint && `, ends in ${now.hint}`;
  const state =
    now.from === "unreadable" ? "Can no longer be read because AUTH_SECRET changed. Enter it again."
    : now.from === "none" ? (normal ? `Using ${normal}` : "Not set")
    : secret ? (now.from === "dashboard" ? `Saved here${ending}` : `Set on the server${ending}`)
    : `Using ${now.hint}`;
  const go = (fn: () => ReturnType<typeof saveApiValue>, text: string) => {
    setDone("");
    run(async () => {
      const r = await fn();
      if (r.ok) setDone(r.warning ?? text);
      return r;
    });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    go(async () => {
      const r = await saveApiValue(id, value);
      if (r.ok) setValue("");
      return r;
    }, `${label} works and is saved`);
  };
  return (
    <form onSubmit={submit} className="py-4">
      <label htmlFor={id} className="font-semibold">{label}</label>
      <p id={`${id}-d`} className="text-sm text-muted">{use} {link && <a href={link[1]} target="_blank" rel="noreferrer" className="text-accent underline">{link[0]}</a>}</p>
      <p className="mt-1 text-sm">{state}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input id={id} aria-describedby={`${id}-d`} type={secret ? "password" : "text"} autoComplete={secret ? "new-password" : "off"} spellCheck={false} required className="field min-w-0 flex-1 basis-64" placeholder={secret ? "Paste a new key" : (normal ?? "")} value={value} onChange={(e) => { setDone(""); setValue(e.target.value); }} />
        <Button type="submit" variant="outline" disabled={busy || !value.trim()}>{busy ? "Checking" : "Save"}</Button>
        {secret && (now.from === "dashboard" || now.from === "environment") && <Button variant="outline" aria-label={`Test ${label}`} disabled={busy} onClick={() => go(() => testApiValue(id), `${label} works`)}>Test</Button>}
        {(now.from === "dashboard" || now.from === "unreadable") && <Button variant="outline" aria-label={`Remove ${label}`} disabled={busy} onClick={() => confirm(`Remove the saved ${label}?`) && go(() => removeApiValue(id), `${label} removed`)}>Remove</Button>}
      </div>
      <p role="status" className={error ? "mt-2 font-semibold text-danger" : "mt-2"}>{error || done}</p>
    </form>
  );
}
