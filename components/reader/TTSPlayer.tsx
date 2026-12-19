"use client";
import { Pause, Play, SkipBack, SkipForward, Square, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { fill, otherLang } from "@/lib/lang";
import { useI18n } from "./i18n";
import { blocks, contentOf, rememberParagraph } from "./position";
import { highlight, textRange } from "./ranges";
import { announce, reducedMotion } from "./settings-store";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const supported = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Shared with the word explainer. */
export function voicesFor(lang: "ur" | "en") {
  if (!supported()) return [];
  return speechSynthesis.getVoices().filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(lang));
}

/** Voices arrive late in some browsers, so wait a moment before deciding there are none. */
function useVoices(lang: "ur" | "en") {
  const [state, set] = useState<{ voices: SpeechSynthesisVoice[]; ready: boolean }>({ voices: [], ready: false });
  useEffect(() => {
    if (!supported()) return set({ voices: [], ready: true });
    const load = (final: boolean) => {
      const voices = voicesFor(lang);
      set((s) => ({ voices, ready: s.ready || final || voices.length > 0 }));
    };
    const onChange = () => load(false);
    load(false);
    const timer = setTimeout(() => load(true), 1200);
    speechSynthesis.addEventListener?.("voiceschanged", onChange);
    return () => {
      clearTimeout(timer);
      speechSynthesis.removeEventListener?.("voiceschanged", onChange);
    };
  }, [lang]);
  return state;
}

export function TTSPlayer({ slug, open, onClose, startAt }: { slug: string; open: boolean; onClose: () => void; startAt: { index: number; key: number } | null }) {
  const { lang, t } = useI18n();
  const { voices, ready } = useVoices(lang);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [total, setTotal] = useState(0);
  const [rate, setRate] = useState(1);
  const [voice, setVoice] = useState("");
  // `run` invalidates events from utterances that were cancelled.
  const live = useRef({ run: 0, index: 0, offset: 0, rate: 1, voice: "", keepAlive: undefined as ReturnType<typeof setInterval> | undefined });

  const silence = useCallback(() => {
    live.current.run++;
    clearInterval(live.current.keepAlive);
    if (supported()) speechSynthesis.cancel();
    highlight("spoken", null);
  }, []);

  const unmark = () => blocks().forEach((b) => delete b.dataset.reading);

  const speak = useCallback(
    (i: number, offset = 0) => {
      const L = live.current;
      silence();
      const all = blocks();
      let n = i;
      while (n < all.length && !contentOf(all[n]!).textContent?.trim()) n++;
      const block = all[n];
      unmark();
      if (!block) {
        L.index = 0;
        L.offset = 0;
        setIndex(0);
        setPlaying(false);
        announce(t.tts.stopped);
        return;
      }
      const run = L.run;
      L.index = n;
      L.offset = offset;
      setIndex(n);
      setTotal(all.length);
      setPlaying(true);
      block.dataset.reading = "";
      const r = block.getBoundingClientRect();
      if (r.top < 100 || r.bottom > innerHeight - 140) block.scrollIntoView({ block: r.height > innerHeight * 0.6 ? "start" : "center", behavior: reducedMotion() ? "instant" : "smooth" });

      const content = contentOf(block);
      const full = content.textContent ?? "";
      const u = new SpeechSynthesisUtterance(full.slice(offset));
      const v = voices.find((x) => x.voiceURI === L.voice) ?? voices[0];
      if (v) u.voice = v;
      u.lang = v?.lang ?? (lang === "ur" ? "ur-PK" : "en-US");
      u.rate = L.rate;
      u.onboundary = (e) => {
        if (run !== L.run || (e.name && e.name !== "word")) return;
        const start = offset + e.charIndex;
        L.offset = start;
        const len = e.charLength || (/^\S+/.exec(full.slice(start))?.[0].length ?? 0);
        if (len) highlight("spoken", textRange(content, start, start + len));
      };
      u.onend = () => run === L.run && speak(n + 1);
      u.onerror = (e) => {
        if (run !== L.run || e.error === "interrupted" || e.error === "canceled") return;
        silence();
        setPlaying(false);
      };
      speechSynthesis.speak(u);
      // Chrome stops network voices after about 15 seconds unless they are nudged.
      if (v && !v.localService && !/Android/.test(navigator.userAgent)) {
        L.keepAlive = setInterval(() => {
          speechSynthesis.pause();
          speechSynthesis.resume();
        }, 10_000);
      }
    },
    [lang, silence, t, voices],
  );

  const pause = () => {
    // Cancelling and resuming from the last word works everywhere; speechSynthesis.pause() does not on Android.
    silence();
    setPlaying(false);
    announce(t.tts.paused);
  };
  const play = () => {
    speak(live.current.index, live.current.offset);
    announce(t.tts.playing);
  };
  const stop = useCallback(() => {
    silence();
    unmark();
    live.current.index = 0;
    live.current.offset = 0;
    setIndex(0);
    setPlaying(false);
  }, [silence]);

  // Leaving the page or switching language must not leave a voice running.
  useEffect(() => stop, [stop]);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-listening", false);
    if (open) document.documentElement.setAttribute("data-listening", "on");
    return () => document.documentElement.removeAttribute("data-listening");
  }, [open]);

  const usable = supported() && voices.length > 0;
  const handled = useRef(0);
  useEffect(() => {
    if (!open || !startAt || !usable || handled.current === startAt.key) return;
    handled.current = startAt.key;
    speak(startAt.index);
    announce(t.tts.playing);
  }, [open, startAt, usable, speak, t]);

  if (!open) return null;
  const close = () => {
    stop();
    onClose();
  };
  const closeButton = <Button aria-label={t.tts.close} onClick={close}><X aria-hidden /></Button>;

  return (
    <section aria-label={t.tts.label} className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-ink bg-bg text-ink" data-testid="player">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-3 py-2">
        {!ready ? (
          <p className="py-3" role="status">…</p>
        ) : !usable ? (
          <>
            <p role="status" className="grow py-2">{supported() ? t.tts.noVoiceOwn : t.tts.unsupported}</p>
            {supported() && (
              <Button asChild variant="solid">
                <Link href={`/${otherLang(lang)}/articles/${slug}`} scroll={false} onClick={rememberParagraph}>{t.tts.switch}</Link>
              </Button>
            )}
            {closeButton}
          </>
        ) : (
          <>
            <div className="flex items-center">
              <Button aria-label={t.tts.prev} onClick={() => speak(Math.max(0, index - 1))}><SkipBack aria-hidden className="rtl:-scale-x-100" /></Button>
              <Button variant="solid" className="mx-1 size-12 rounded-full px-0" aria-label={playing ? t.tts.pause : t.tts.play} onClick={playing ? pause : play}>{playing ? <Pause aria-hidden /> : <Play aria-hidden className="rtl:-scale-x-100" />}</Button>
              <Button aria-label={t.tts.next} onClick={() => speak(index + 1)}><SkipForward aria-hidden className="rtl:-scale-x-100" /></Button>
              <Button aria-label={t.tts.stop} onClick={() => { stop(); announce(t.tts.stopped); }}><Square aria-hidden /></Button>
            </div>
            {total > 0 && <p className="text-sm text-muted">{fill(t.tts.position, { i: index + 1, n: total })}</p>}
            <label className="flex items-center gap-2 text-sm">
              {t.tts.speed}
              <select
                className="min-h-11 rounded border border-line bg-bg px-2"
                value={rate}
                onChange={(e) => {
                  const r = Number(e.target.value);
                  setRate(r);
                  live.current.rate = r;
                  if (playing) speak(live.current.index, live.current.offset);
                }}
              >
                {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
              </select>
            </label>
            <label className="flex min-w-0 items-center gap-2 text-sm">
              {t.tts.voice}
              <select
                className="min-h-11 w-40 rounded border border-line bg-bg px-2"
                value={voice || voices[0]!.voiceURI}
                onChange={(e) => {
                  setVoice(e.target.value);
                  live.current.voice = e.target.value;
                  if (playing) speak(live.current.index, live.current.offset);
                }}
              >
                {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
              </select>
            </label>
            {closeButton}
          </>
        )}
      </div>
    </section>
  );
}
