"use client";
import { useEffect, useRef } from "react";

type Api = { render: (el: HTMLElement, o: Record<string, unknown>) => string; remove: (id: string) => void };
declare global {
  interface Window { turnstile?: Api }
}
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<void> | null = null;
const load = () =>
  (loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error("turnstile"));
    };
    document.head.append(s);
  }));

export const turnstileKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

/**
 * Cloudflare's robot check. Change `resetKey` to ask for a fresh token after each use.
 * With `active` false it only holds its space and nothing is fetched from Cloudflare.
 */
export function Turnstile({ lang, active = true, resetKey, onToken }: { lang: string; active?: boolean; resetKey?: number; onToken: (t: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onToken);
  useEffect(() => void (cb.current = onToken));
  useEffect(() => {
    if (!turnstileKey || !active) return;
    let id: string | undefined;
    let gone = false;
    load()
      .then(() => {
        if (gone || !ref.current || !window.turnstile) return;
        id = window.turnstile.render(ref.current, { sitekey: turnstileKey, language: lang, size: "flexible", callback: (t: string) => cb.current(t), "expired-callback": () => cb.current(""), "error-callback": () => cb.current("") });
      })
      .catch(() => {});
    return () => {
      gone = true;
      if (id) window.turnstile?.remove(id);
    };
  }, [lang, active, resetKey]);
  return turnstileKey ? <div ref={ref} className="min-h-[65px] max-w-sm" data-testid="turnstile" /> : null;
}
