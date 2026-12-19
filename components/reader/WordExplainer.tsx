"use client";
import * as Popover from "@radix-ui/react-popover";
import { ExternalLink, Volume2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { fill, otherLang, type Lang } from "@/lib/lang";
import { useI18n } from "./i18n";
import { highlight, sentenceAround, wordAt, wordAtPoint } from "./ranges";
import { useLookupOn } from "./settings-store";
import { voicesFor } from "./TTSPlayer";

type Payload = { definitions?: { partOfSpeech: string; text: string }[]; explanation?: string; translation?: string };
type Entry = Payload & { state: "loading" | "done" | "failed" };
const memory = new Map<string, Payload>();

const HOVER_MS = 600;

async function lookup(word: string, lang: Lang, sentence: string, show: (e: Entry) => void) {
  const key = `${lang}:${word.toLowerCase()}`;
  const hit = memory.get(key);
  if (hit) return show({ ...hit, state: "done" });
  let data: Payload = {};
  let dictionaryUp = true;
  try {
    const res = await fetch(`/api/dictionary?${new URLSearchParams({ word, lang })}`);
    if (!res.ok) throw new Error();
    data = (await res.json()) as Payload;
  } catch {
    dictionaryUp = false;
  }
  const found = Boolean(data.definitions?.length);
  if (found) show({ ...data, state: "done" });
  if (!data.translation || (!found && !data.explanation)) {
    try {
      const res = await fetch("/api/explain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ word, lang, sentence, explain: !found }) });
      if (res.ok) data = { ...data, ...((await res.json()) as Payload), definitions: data.definitions };
    } catch {
      // The dictionary result still stands on its own.
    }
  }
  const any = found || data.explanation || data.translation;
  if (dictionaryUp || any) memory.set(key, data);
  show({ ...data, state: any || dictionaryUp ? "done" : "failed" });
}

export function WordExplainer() {
  const { lang, t } = useI18n();
  const on = useLookupOn();
  const [target, setTarget] = useState<{ word: string; keyboard: boolean } | null>(null);
  const [entry, setEntry] = useState<Entry>({ state: "loading" });
  const anchor = useRef<{ getBoundingClientRect: () => DOMRect }>({ getBoundingClientRect: () => new DOMRect() });
  const current = useRef({ word: "", seq: 0 });
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const returnTo = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    current.current.word = "";
    current.current.seq++;
    highlight("lookup", null);
    setTarget(null);
  }, []);

  const show = useCallback(
    (hit: { range: Range; word: string }, keyboard = false) => {
      const c = current.current;
      clearTimeout(hideTimer.current);
      if (c.word === hit.word && !keyboard) return;
      const block = (hit.range.startContainer.parentElement ?? document.body).closest(".block-content");
      if (!block) return;
      c.word = hit.word;
      const seq = ++c.seq;
      const range = hit.range;
      anchor.current = { getBoundingClientRect: () => range.getClientRects()[0] ?? range.getBoundingClientRect() };
      highlight("lookup", range);
      returnTo.current = document.activeElement as HTMLElement | null;
      setEntry({ state: "loading" });
      setTarget({ word: hit.word, keyboard });
      void lookup(hit.word, lang, sentenceAround(block.textContent ?? "", hit.word), (e) => seq === c.seq && setEntry(e));
    },
    [lang],
  );

  useEffect(() => {
    if (!on) return;
    const root = document.querySelector<HTMLElement>("[data-article] .prose");
    if (!root) return;
    let hover: ReturnType<typeof setTimeout>;
    let press: ReturnType<typeof setTimeout>;
    let pressed = false;
    let start = { x: 0, y: 0 };
    const skip = (e: Event) => (e.target as HTMLElement).closest("a, button, .ad");

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) clearTimeout(press);
        return;
      }
      clearTimeout(hover);
      const { clientX: x, clientY: y } = e;
      if (e.buttons || skip(e)) return;
      hover = setTimeout(() => {
        const hit = wordAtPoint(x, y);
        if (hit && getSelection()?.isCollapsed !== false) show(hit);
      }, HOVER_MS);
      // Moving off the word closes the popover, with time to reach it.
      if (current.current.word && wordAtPoint(x, y)?.word !== current.current.word) {
        clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(close, 450);
      } else clearTimeout(hideTimer.current);
    };
    const onLeave = () => {
      clearTimeout(hover);
      if (current.current.word) hideTimer.current = setTimeout(close, 450);
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || skip(e)) return;
      pressed = false;
      start = { x: e.clientX, y: e.clientY };
      press = setTimeout(() => {
        const hit = wordAtPoint(start.x, start.y);
        if (hit) {
          pressed = true;
          show(hit);
        }
      }, 500);
    };
    const onUp = () => clearTimeout(press);
    const onClick = (e: MouseEvent) => {
      const touch = (e as PointerEvent).pointerType === "touch" || (e as PointerEvent).pointerType === "pen";
      if (!touch || skip(e) || pressed) return;
      const hit = wordAtPoint(e.clientX, e.clientY);
      if (hit) show(hit);
    };
    const onMenu = (e: Event) => pressed && e.preventDefault();
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "d" && e.code !== "KeyD") return;
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input, textarea, select, [contenteditable]")) return;
      const sel = getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const r = sel.getRangeAt(0);
      if (!root.contains(r.startContainer)) return;
      const text = r.startContainer.textContent ?? "";
      const skipSpace = /^\s*/.exec(text.slice(r.startOffset))?.[0].length ?? 0;
      const hit = wordAt(r.startContainer, r.startOffset + skipSpace);
      if (hit) {
        e.preventDefault();
        show(hit, true);
      }
    };
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("click", onClick);
    root.addEventListener("contextmenu", onMenu);
    addEventListener("keydown", onKey);
    return () => {
      clearTimeout(hover);
      clearTimeout(press);
      clearTimeout(hideTimer.current);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      root.removeEventListener("click", onClick);
      root.removeEventListener("contextmenu", onMenu);
      removeEventListener("keydown", onKey);
      close();
    };
  }, [on, show, close]);

  if (!target) return null;
  const { word } = target;
  const canSpeak = voicesFor(lang).length > 0;
  const say = () => {
    const u = new SpeechSynthesisUtterance(word);
    const v = voicesFor(lang)[0];
    if (v) [u.voice, u.lang] = [v, v.lang];
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  };
  const nothing = entry.state === "done" && !entry.definitions?.length && !entry.explanation;

  return (
    <Popover.Root open onOpenChange={(o) => !o && close()}>
      <Popover.Anchor virtualRef={anchor} />
      <Popover.Portal>
        <Popover.Content
          key={word}
          aria-label={fill(t.word.label, { word })}
          data-testid="word-popover"
          side="top"
          sideOffset={8}
          collisionPadding={12}
          onOpenAutoFocus={(e) => !target.keyboard && e.preventDefault()}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (target.keyboard) returnTo.current?.focus?.();
          }}
          onPointerEnter={() => clearTimeout(hideTimer.current)}
          onPointerLeave={(e) => e.pointerType === "mouse" && (hideTimer.current = setTimeout(close, 450))}
          className="z-50 max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded border-2 border-ink bg-bg p-4 text-ink"
        >
          <div className="flex items-center gap-1">
            <p lang={lang} className="title grow text-2xl">{word}</p>
            {canSpeak && <Button aria-label={fill(t.word.say, { word })} onClick={say}><Volume2 aria-hidden /></Button>}
            <Button aria-label={t.word.close} onClick={close}><X aria-hidden /></Button>
          </div>
          <div aria-live="polite">
            {entry.state === "loading" && <p className="text-muted">{t.word.loading}</p>}
            {entry.state === "failed" && <p>{t.word.failed}</p>}
            {nothing && <p>{t.word.none}</p>}
            {Boolean(entry.definitions?.length) && (
              <ul lang="en" dir="ltr" className="space-y-1.5 text-start">
                {entry.definitions!.slice(0, 3).map((d, i) => (
                  <li key={i}><span className="text-sm text-muted italic">{d.partOfSpeech}</span> {d.text}</li>
                ))}
              </ul>
            )}
            {entry.explanation && <p><span className="block text-sm text-muted">{t.word.context}</span>{entry.explanation}</p>}
            {entry.translation && <p className="mt-2"><span className="block text-sm text-muted">{t.word.translation}</span><span lang={otherLang(lang)} dir="auto" className="text-lg">{entry.translation}</span></p>}
          </div>
          <a href={`https://www.google.com/search?q=${encodeURIComponent(fill(t.word.query, { word }))}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-2 text-accent underline underline-offset-4">
            {t.word.google}<ExternalLink aria-hidden className="size-4" /><span className="sr-only">({t.word.newTab})</span>
          </a>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
