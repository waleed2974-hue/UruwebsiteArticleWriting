import { Play } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import type { Block } from "@/lib/articleBody";
import { dirOf, fill, type Lang } from "@/lib/lang";

/** The article text. No client code, so the editor preview can render it too. `html` was sanitized by toBlocks(). */
export function ArticleBody({ blocks, lang, playLabel, inArticleAd }: { blocks: Block[]; lang: Lang; playLabel?: string; inArticleAd?: ReactNode }) {
  let paragraphs = 0;
  return (
    <div className="prose" lang={lang} dir={dirOf(lang)}>
      {blocks.map((b, i) => {
        if (b.tag === "p") paragraphs++;
        const adHere = inArticleAd && b.tag === "p" && paragraphs === 3;
        return (
          <Fragment key={i}>
            <div className="block" data-block={i}>
              {playLabel && b.text && (
                <button type="button" className="block-play" data-play={i} aria-label={fill(playLabel, { n: i + 1 })}>
                  <Play aria-hidden fill="currentColor" />
                </button>
              )}
              <div className="block-content" dangerouslySetInnerHTML={{ __html: b.html }} />
            </div>
            {adHere && inArticleAd}
          </Fragment>
        );
      })}
    </div>
  );
}
