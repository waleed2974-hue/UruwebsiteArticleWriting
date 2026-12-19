"use client";
import { Bookmark as Mark, BookmarkCheck, Headphones, Share2, WholeWord } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { fill } from "@/lib/lang";
import { cn } from "@/lib/utils";
import { readBookmarks, toggleBookmark, type Bookmark } from "./bookmarks";
import { useI18n } from "./i18n";
import { LanguageToggle } from "./LanguageToggle";
import { announce, updateSettings, useLookupOn, useReaderSettings } from "./settings-store";
import { SettingsPanel } from "./SettingsPanel";
import { TTSPlayer } from "./TTSPlayer";
import { WordExplainer } from "./WordExplainer";

export function ReaderToolbar({ article, title }: { article: Bookmark; title: string }) {
  const { t } = useI18n();
  const focus = useReaderSettings().focus;
  const lookup = useLookupOn();
  const [player, setPlayer] = useState(false);
  const [startAt, setStartAt] = useState<{ index: number; key: number } | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => setSaved(readBookmarks().some((b) => b.slug === article.slug)), [article.slug]);

  // Paragraph buttons are plain markup; one listener serves them all.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const i = (e.target as HTMLElement).closest<HTMLElement>("[data-play]")?.dataset.play;
      if (i === undefined) return;
      setPlayer(true);
      setStartAt({ index: Number(i), key: Date.now() });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const share = async () => {
    const url = location.href.split("#")[0]!;
    if (navigator.share) return navigator.share({ title, url }).catch(() => {});
    await navigator.clipboard.writeText(url);
    setCopied(true);
    announce(t.toolbar.copied);
    setTimeout(() => setCopied(false), 2500);
  };

  const label = "hidden lg:inline text-sm";
  return (
    <>
      <div role="toolbar" aria-label={t.toolbar.label} className="sticky top-0 z-20 -mx-4 flex flex-wrap items-center gap-y-1 border-b border-line bg-bg px-2 py-2 max-sm:[&_a]:min-w-11 max-sm:[&_a]:px-2 max-sm:[&>button]:px-0 sm:gap-x-1 md:mx-0 md:px-0">
        <LanguageToggle className="me-auto" />
        {focus && <Button variant="outline" onClick={() => updateSettings({ focus: false })}>{t.toolbar.exitFocus}</Button>}
        <Button aria-label={t.toolbar.listen} aria-pressed={player} onClick={() => { setPlayer(true); setStartAt({ index: 0, key: Date.now() }); }}><Headphones aria-hidden /><span className={label}>{t.toolbar.listen}</span></Button>
        <Button
          aria-label={t.toolbar.lookup}
          aria-pressed={lookup}
          title={t.toolbar.lookup}
          className={cn(lookup && "bg-surface shadow-[inset_0_-3px_0_var(--accent)]")}
          onClick={() => {
            updateSettings({ lookup: !lookup });
            announce(fill(t.settings.changed, { name: t.toolbar.lookup, value: lookup ? t.settings.off : t.settings.on }));
          }}
        >
          <WholeWord aria-hidden />
        </Button>
        <SettingsPanel />
        <Button aria-label={t.toolbar.share} onClick={share}><Share2 aria-hidden />{copied && <span className="text-sm">{t.toolbar.copied}</span>}</Button>
        <Button
          aria-label={t.toolbar.bookmark}
          aria-pressed={saved}
          onClick={() => {
            const now = toggleBookmark(article);
            setSaved(now);
            announce(now ? t.toolbar.saved : t.toolbar.unsaved);
          }}
        >
          {saved ? <BookmarkCheck aria-hidden /> : <Mark aria-hidden />}
        </Button>
      </div>
      <TTSPlayer slug={article.slug} open={player} onClose={() => setPlayer(false)} startAt={startAt} />
      <WordExplainer />
    </>
  );
}
