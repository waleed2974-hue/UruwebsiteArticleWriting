"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { fill } from "@/lib/lang";
import { useI18n } from "./i18n";
import { blocks, restoreParagraph } from "./position";
import { announce, applyCurrent, changeSize, getSettingsNow, updateSettings, useReaderSettings } from "./settings-store";

const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** In the site layout: re-applies settings when switching language replaces <html>, and handles shortcuts. */
export function SettingsEffects() {
  const { lang, t } = useI18n();
  useIsoLayout(() => applyCurrent(), [lang]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      if ((e.target as HTMLElement).closest("input, textarea, [contenteditable]")) return;
      e.preventDefault();
      const size = changeSize(e.key === "ArrowUp" ? 1 : -1, lang, getSettingsNow());
      announce(fill(t.settings.changed, { name: t.settings.size, value: `${size}px` }));
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [lang, t]);
  return null;
}

/** On article pages: counts the view, restores the paragraph, and runs the ruler and focus mode. */
export function ArticleEffects({ id }: { id: string }) {
  const s = useReaderSettings();

  // Braces matter: an effect may only return a clean-up function, and scrollTo returns a promise in newer browsers.
  useIsoLayout(() => {
    restoreParagraph();
  }, []);

  useEffect(() => {
    const key = `viewed:${id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    fetch(`/api/views/${id}`, { method: "POST", keepalive: true }).catch(() => {});
  }, [id]);

  useEffect(() => {
    if (!s.focus) return;
    let frame = 0;
    const mark = () => {
      frame = 0;
      const mid = innerHeight * 0.4;
      let best: HTMLElement | undefined;
      let dist = Infinity;
      for (const b of blocks()) {
        delete b.dataset.current;
        const r = b.getBoundingClientRect();
        const d = r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
        if (d < dist) [best, dist] = [b, d];
      }
      if (best) best.dataset.current = "";
    };
    const onScroll = () => (frame ||= requestAnimationFrame(mark));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && updateSettings({ focus: false });
    mark();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      removeEventListener("keydown", onKey);
      blocks().forEach((b) => delete b.dataset.current);
    };
  }, [s.focus]);

  return s.ruler ? <ReadingRuler /> : null;
}

function ReadingRuler() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const move = (y: number) => {
      if (ref.current) ref.current.style.top = `${y}px`;
    };
    const onMouse = (e: PointerEvent) => move(e.clientY);
    const onFocus = (e: FocusEvent) => {
      const r = (e.target as HTMLElement).getBoundingClientRect();
      move(r.top + Math.min(r.height / 2, 24));
    };
    addEventListener("pointermove", onMouse, { passive: true });
    addEventListener("focusin", onFocus);
    return () => {
      removeEventListener("pointermove", onMouse);
      removeEventListener("focusin", onFocus);
    };
  }, []);
  return <div ref={ref} aria-hidden className="ruler" data-testid="ruler" style={{ top: "40vh" }} />;
}
